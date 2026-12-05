#include <chrono>
#include <cstdint>

#include "engine.h"
#include "rt/stall_detector.h"

#ifdef MA_SUPPORT_AAUDIO
#include <dlfcn.h>
#endif

namespace kitbag {

namespace {

// A started stream renders every few ms; 1.5 s of nothing is a dead stream,
// and outlasts miniaudio's own reroute so the two do not race.
constexpr std::chrono::milliseconds kStallAfter{1500};
constexpr std::chrono::milliseconds kWatchEvery{250};
constexpr uint64_t kNotIdle = UINT64_MAX;

uint64_t NowMs() {
  return static_cast<uint64_t>(
      std::chrono::duration_cast<std::chrono::milliseconds>(
          std::chrono::steady_clock::now().time_since_epoch()
      )
          .count()
  );
}

}  // namespace

bool Engine::OpenDevice() {
  ma_device_config config = ma_device_config_init(ma_device_type_playback);
  config.playback.format = ma_format_f32;
  config.playback.channels = kChannelCount;
  config.sampleRate = kSampleRate;
  // Zero at Init takes the backend's period. A reopen pins the width the
  // read-ahead was sized for; fixed-size callbacks hold it whatever the backend.
  config.periodSizeInFrames = callback_frames_;
  config.dataCallback = DataCallback;
  config.notificationCallback = OnNotification;
  config.pUserData = this;
  if (ma_device_init(context_, &config, &device_) != MA_SUCCESS) {
    return false;
  }
  device_ready_ = true;
  device_started_ = false;
  ResolveDeviceIdReader();
  RefreshOutputDeviceId();
  return true;
}

// A stream the system killed cannot start again; only a new one can. Uninit
// joins miniaudio's threads, so this must not run from a notification.
bool Engine::ReopenDevice() {
  if (device_ready_) {
    ma_device_uninit(&device_);
    device_ready_ = false;
  }
  MarkStopped();
  return OpenDevice() && StartDevice();
}

// The callback can run before ma_device_start returns. True is the safe side,
// since it only defers frees, so it leads the start and trails a failed one.
bool Engine::StartDevice() {
  device_running_.store(true, std::memory_order_release);
  device_started_ = true;
  const bool started = ma_device_start(&device_) == MA_SUCCESS;
  if (!started) MarkStopped();
  return started;
}

// Every drop of the running flag hands the tone ring to the control thread, so
// no command waits for a setter or a start to be drained.
void Engine::MarkStopped() {
  device_running_.store(false, std::memory_order_release);
  tone_.ApplyCommands();
}

// A worker thread that stops by itself leaves its stop event signalled, and the
// next ma_device_stop returns on it while the callback runs; a new device has none.
bool Engine::StartOrReopen() {
  const bool reusable =
      device_ready_ && !(device_started_ && HasWorkerThread());
  return (reusable && StartDevice()) || ReopenDevice();
}

bool Engine::HasWorkerThread() const {
  const ma_backend_callbacks& backend = device_.pContext->callbacks;
  return backend.onDeviceRead != nullptr || backend.onDeviceWrite != nullptr ||
         backend.onDeviceDataLoop != nullptr;
}

// Same clock: frames_rendered_ carries on, so the metronome's schedule and
// anchors stay valid and the click resumes where the song is.
void Engine::RestartDevice() {
  if (device_ready_) {
    restarting_.store(true, std::memory_order_relaxed);
    ma_device_stop(&device_);
    restarting_.store(false, std::memory_order_relaxed);
  }
  StartOrReopen();
}

void Engine::StopDevice() {
  if (device_ready_) {
    restarting_.store(true, std::memory_order_relaxed);
    ma_device_stop(&device_);
  }
  // ma_device_stop returns once no callback can run: StartOrReopen never starts
  // a worker-thread device twice, so no leftover stop signal cuts its wait short.
  MarkStopped();
  output_device_id_.store(KB_NO_OUTPUT_DEVICE_ID, std::memory_order_relaxed);
  restarting_.store(false, std::memory_order_relaxed);
  render_clock_.Clear();
}

// Not in miniaudio's AAudio table, and linking it would stop API 24-26 loading.
void Engine::ResolveDeviceIdReader() {
#ifdef MA_SUPPORT_AAUDIO
  ma_context* context = device_.pContext;
  if (context->backend != ma_backend_aaudio) {
    return;
  }
  aaudio_device_id_ = reinterpret_cast<AAudioDeviceIdFn>(
      dlsym(context->aaudio.hAAudio, "AAudioStream_getDeviceId")
  );
#endif
}

// Only from miniaudio's started and rerouted notifications or Init, when the
// stream is open: a reroute replaces it on miniaudio's thread, outside our locks.
void Engine::RefreshOutputDeviceId() {
#ifdef MA_SUPPORT_AAUDIO
  auto* stream =
      static_cast<struct AAudioStreamStruct*>(device_.aaudio.pStreamPlayback);
  if (aaudio_device_id_ != nullptr && stream != nullptr) {
    output_device_id_.store(
        aaudio_device_id_(stream),
        std::memory_order_relaxed
    );
  }
#endif
}

void Engine::OnNotification(const ma_device_notification* notification) {
  auto* engine = static_cast<Engine*>(notification->pDevice->pUserData);
  if (notification->type == ma_device_notification_type_started ||
      notification->type == ma_device_notification_type_rerouted) {
    engine->RefreshOutputDeviceId();
    return;
  }
  if (notification->type != ma_device_notification_type_stopped ||
      engine->restarting_.load(std::memory_order_relaxed)) {
    return;
  }
  // The device cannot be restarted from inside its own notification.
  engine->stopped_unexpectedly_.store(true, std::memory_order_relaxed);
  engine->watchdog_wake_.notify_one();
}

void Engine::StartWatchdog() {
  if (watchdog_.joinable()) {
    return;
  }
  {
    const std::lock_guard<std::mutex> lock(watchdog_mutex_);
    watchdog_exit_ = false;
  }
  watchdog_ = std::thread([this] { WatchOutput(); });
}

void Engine::StopWatchdog() {
  if (!watchdog_.joinable()) {
    return;
  }
  {
    const std::lock_guard<std::mutex> lock(watchdog_mutex_);
    watchdog_exit_ = true;
  }
  watchdog_wake_.notify_one();
  watchdog_.join();
}

void Engine::WatchOutput() {
  StallDetector stall(static_cast<uint64_t>(kStallAfter.count()));
  stall.Reset(frames_rendered(), NowMs());
  uint64_t idle_since_ms = kNotIdle;
  std::unique_lock<std::mutex> lock(watchdog_mutex_);
  while (!watchdog_exit_) {
    watchdog_wake_.wait_for(lock, kWatchEvery);
    if (watchdog_exit_) {
      break;
    }
    lock.unlock();
    const bool stopped_idle = WatchTick(stall, &idle_since_ms);
    lock.lock();
    if (stopped_idle) {
      break;
    }
  }
}

bool Engine::WatchTick(StallDetector& stall, uint64_t* idle_since_ms) {
  const std::unique_lock<std::mutex> lifecycle(
      lifecycle_mutex_,
      std::try_to_lock
  );
  if (!lifecycle.owns_lock()) {
    return false;
  }
  const uint64_t now = NowMs();
  const bool stopped =
      stopped_unexpectedly_.exchange(false, std::memory_order_relaxed);
  if (stopped || stall.Observe(frames_rendered(), now)) {
    RestartDevice();
    stall.Reset(frames_rendered(), NowMs());
    *idle_since_ms = kNotIdle;
    return false;
  }
  if (!IsIdle()) {
    *idle_since_ms = kNotIdle;
    return false;
  }
  if (*idle_since_ms == kNotIdle) {
    *idle_since_ms = now;
  }
  if (now - *idle_since_ms < idle_grace_ms_.load(std::memory_order_relaxed)) {
    return false;
  }
  StopDevice();
  return true;
}

}  // namespace kitbag
