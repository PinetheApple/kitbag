#include "engine.h"

#include <algorithm>
#include <cstdint>

#include "rt/monotonic_clock.h"

namespace kitbag {

namespace {

#ifdef KITBAG_TSAN_CONTROL_RELAXED_TICK
#ifndef __SANITIZE_THREAD__
#error \
    "The relaxed tick is the TSan gate's negative control, never a real build."
#endif
constexpr std::memory_order kTickOrder = std::memory_order_relaxed;
#else
constexpr std::memory_order kTickOrder = std::memory_order_seq_cst;
#endif

}  // namespace

Engine::~Engine() {
  Stop();
  if (device_ready_) {
    ma_device_uninit(&device_);
  }
}

bool Engine::Init() {
  if (!OpenDevice()) {
    return false;
  }
  callback_frames_ = device_.playback.intermediaryBufferCap;
  ReserveCallbackFrames(callback_frames_);
  return true;
}

bool Engine::Start() {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return StartLocked();
}

bool Engine::StartLocked() {
  const bool never_opened = callback_frames_ == 0;
  if (never_opened) {
    return false;
  }
  if (device_running_.load(std::memory_order_relaxed)) {
    return true;
  }
  StopWatchdog();
  ReleaseRetired();
  for (Metronome& metronome : metronomes_) metronome.DropQueuedPreviews();
  stopped_unexpectedly_.store(false, std::memory_order_relaxed);
  const bool started = StartOrReopen();
  if (started) {
    StartWatchdog();
  }
  return started;
}

void Engine::Stop() {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  StopDevice();
  StopWatchdog();
  ReleaseRetired();
}

bool Engine::Hold() {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  ++holders_;
  return StartLocked();
}

void Engine::Release() {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  if (holders_ > 0) {
    --holders_;
  }
}

void Engine::ResetHolders() {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  holders_ = 0;
}

bool Engine::idle() const {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return IsIdle();
}

int32_t Engine::holders() const {
  const std::lock_guard<std::mutex> lock(lifecycle_mutex_);
  return holders_;
}

void Engine::StopDevice() {
  if (device_ready_) {
    restarting_.store(true, std::memory_order_relaxed);
    ma_device_stop(&device_);
  }
  // ma_device_stop blocks until the callback has returned, so from here on
  // there is no reader.
  device_running_.store(false, std::memory_order_release);
  output_device_id_.store(KB_NO_OUTPUT_DEVICE_ID, std::memory_order_relaxed);
  restarting_.store(false, std::memory_order_relaxed);
  render_clock_.Clear();
}

// Control thread only, device stopped: the retire lists belong to the
// publishing thread, so the watchdog leaves them for the next Start or Stop.
void Engine::ReleaseRetired() {
  for (Metronome& metronome : metronomes_) metronome.ReleaseRetired();
  mixer_.ReleaseRetiredSources();
  player_.ReleaseRetiredSources();
}

// The mirrors cover a stop still queued in the ring, the intents a start.
bool Engine::IsIdle() const {
  return holders_ == 0 && !metronome_intent() && !mixer_intent_.load() &&
         !rig_click_intent_.load() && !metronome().is_running() &&
         !mixer_.is_playing() && !metronome().rig_click().is_active();
}

// CLOCK_BOOTTIME is not in every arm64 vDSO, so the callback stamps only
// CLOCK_MONOTONIC and the conversion runs here, off the audio thread.
bool Engine::FrameAtBoottime(int64_t boottime_ns, int64_t* out_frame) const {
  ClockPair pair{};
  if (!render_clock_.Read(&pair)) return false;
  const int64_t monotonic_ns = boottime_ns - Suspended();
  *out_frame =
      pair.frame + NsToFrames(monotonic_ns - pair.monotonic_ns, kSampleRate);
  return true;
}

int64_t Engine::Suspended() const {
#ifdef KITBAG_BUILD_TOOLS
  const int64_t forced = suspended_override_ns_.load(std::memory_order_relaxed);
  if (forced != kMeasureSuspended) return forced;
#endif
  return SuspendedNs();
}

int32_t Engine::OutputDeviceId() const {
  if (!is_running()) return KB_NO_OUTPUT_DEVICE_ID;
  return output_device_id_.load(std::memory_order_relaxed);
}

void Engine::DataCallback(
    ma_device* device,
    void* output,
    const void* input,
    ma_uint32 frame_count
) {
  (void)input;
  auto* engine = static_cast<Engine*>(device->pUserData);
  engine->Render(static_cast<float*>(output), frame_count, MonotonicNs());
}

// Scratch covers kMaxBlockFrames; the read-ahead behind it is sized for the
// whole callback (ReserveCallbackFrames), so slicing never outruns a ring.
void Engine::Render(float* output, uint32_t frame_count, int64_t monotonic_ns) {
  render_clock_.Publish(
      static_cast<int64_t>(frames_rendered_.load(std::memory_order_relaxed)),
      monotonic_ns
  );
  while (frame_count > 0) {
    const uint32_t slice =
        std::min(frame_count, StreamingTrack::kMaxBlockFrames);
    RenderSlice(output, slice);
    output += static_cast<size_t>(slice) * kChannelCount;
    frame_count -= slice;
  }
}

void Engine::RenderSlice(float* output, uint32_t frame_count) {
  // Engine-clock frame of output[0], which every scheduled start and grid
  // anchor is expressed against. Advanced once after the slice.
  const uint64_t block_start_frame =
      frames_rendered_.load(std::memory_order_relaxed);

  // Process clears the buffer (memset) and mixes the stems; the player and the
  // metronome then accumulate on top, so the three compose additively.
  mixer_.Process(output, frame_count, block_start_frame);
  player_.Render(output, frame_count);

  const int32_t selected = selected_metronome_slot();
  for (int32_t slot = 0; slot < kMetronomeSlots; ++slot) {
    RenderMetronome(
        slot,
        slot == selected,
        output,
        frame_count,
        block_start_frame
    );
  }

  // seq_cst pairs with RtPublisher's swap; see rt_publisher.h.
  frames_rendered_.fetch_add(frame_count, kTickOrder);
}

void Engine::RenderMetronome(
    int32_t slot,
    bool selected,
    float* output,
    uint32_t frame_count,
    uint64_t block_start_frame
) {
  Metronome& metronome = metronomes_[slot];
  if (selected) {
    metronome.Render(
        output,
        frame_count,
        kSampleRate,
        kChannelCount,
        block_start_frame,
        &mixer_.song_clock()
    );
  } else {
    metronome.RenderSuspended(output, frame_count, kChannelCount);
  }
  uint32_t ended = metronome.TakeEndedIntent();
  if (ended != Metronome::kNoIntent) {
    metronome_intents_[slot].compare_exchange_strong(
        ended,
        Metronome::kNoIntent
    );
  }
}

}  // namespace kitbag
