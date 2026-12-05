#include "rt/fake_audio_server.h"

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdlib>
#include <thread>

#include "engine.h"
#include "heap_probe.h"

namespace {

constexpr uint32_t kChannels = kitbag::Engine::kChannelCount;
constexpr uint32_t kRate = kitbag::Engine::kSampleRate;
constexpr uint32_t kPeriods = 2;
constexpr int64_t kSpeedup = 5;
constexpr int64_t kNsPerSecond = 1000000000;
constexpr std::chrono::milliseconds kFrozenPoll{1};
constexpr int kPullsBeforeStartReturns = 4;
constexpr std::chrono::milliseconds kSlowWrite{200};

}  // namespace

namespace fake_server {

FakeAudioServer::FakeAudioServer(size_t capture_frames, Threading threading)
    : threading_(threading),
      block_(static_cast<size_t>(kWidePeriodFrames) * kChannels) {
  capture_.resize(capture_frames);
  ma_context_config config = ma_context_config_init();
  config.pUserData = this;
  config.custom.onContextInit = OnContextInit;
  const ma_backend backends[] = {ma_backend_custom};
  ok_ = ma_context_init(backends, 1, &config, &context_) == MA_SUCCESS;
}

FakeAudioServer::~FakeAudioServer() {
  JoinStream();
  if (ok_) ma_context_uninit(&context_);
}

void FakeAudioServer::Kill() {
  freeze_dead_.store(false);
  generation_.fetch_add(1);
}

void FakeAudioServer::Freeze() {
  freeze_dead_.store(true);
  generation_.fetch_add(1);
}

std::vector<float> FakeAudioServer::Capture() const {
  const size_t heard = std::min<size_t>(next_frame_.load(), capture_.size());
  return {capture_.begin(), capture_.begin() + static_cast<ptrdiff_t>(heard)};
}

FakeAudioServer* FakeAudioServer::Self(ma_device* device) {
  return static_cast<FakeAudioServer*>(device->pContext->pUserData);
}

ma_result FakeAudioServer::OnContextInit(
    ma_context* context,
    const ma_context_config* config,
    ma_backend_callbacks* callbacks
) {
  (void)config;
  const FakeAudioServer* self =
      static_cast<const FakeAudioServer*>(context->pUserData);
  callbacks->onDeviceInit = OnDeviceInit;
  callbacks->onDeviceUninit = OnDeviceUninit;
  callbacks->onDeviceStart = OnDeviceStart;
  callbacks->onDeviceStop = OnDeviceStop;
  if (self->threading_ == Threading::kWorker) {
    callbacks->onDeviceDataLoop = OnDataLoop;
  }
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceInit(
    ma_device* device,
    const ma_device_config* config,
    ma_device_descriptor* playback,
    ma_device_descriptor* capture
) {
  (void)config;
  (void)capture;
  FakeAudioServer* self = Self(device);
  if (self->down_.load()) return MA_ERROR;
  self->inits_.fetch_add(1);
  self->stream_generation_.store(self->generation_.load());
  playback->format = ma_format_f32;
  playback->channels = kChannels;
  playback->sampleRate = kRate;
  ma_channel_map_init_standard(
      ma_standard_channel_map_default,
      playback->channelMap,
      MA_MAX_CHANNELS,
      kChannels
  );
  playback->periodSizeInFrames =
      self->wide_.load() ? kWidePeriodFrames : kPeriodFrames;
  playback->periodCount = kPeriods;
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceStart(ma_device* device) {
  FakeAudioServer* self = Self(device);
  self->starts_.fetch_add(1);
  if (self->down_.load() || self->StreamDead()) return MA_ERROR;
  // AAudio's requestStart can call back before it returns, and so does this.
  for (int i = 0; i < kPullsBeforeStartReturns; ++i) {
    self->Pull(device, device->playback.internalPeriodSizeInFrames);
  }
  if (self->threading_ == Threading::kAsync) {
    self->stream_thread_ =
        std::thread([self, device] { self->RunStream(device); });
  }
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceStop(ma_device* device) {
  Self(device)->JoinStream();
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceUninit(ma_device* device) {
  Self(device)->JoinStream();
  return MA_SUCCESS;
}

void FakeAudioServer::JoinStream() {
  if (stream_thread_.joinable()) stream_thread_.join();
}

// An async stream begins while miniaudio still says starting.
bool FakeAudioServer::Live(ma_device* device) {
  const ma_device_state state = ma_device_get_state(device);
  return state == ma_device_state_started || state == ma_device_state_starting;
}

bool FakeAudioServer::StreamDead() const {
  return stream_generation_.load() != generation_.load();
}

ma_result FakeAudioServer::OnDataLoop(ma_device* device) {
  Self(device)->RunStream(device);
  return MA_SUCCESS;
}

void FakeAudioServer::RunStream(ma_device* device) {
  streaming_.store(true);
  Stream(device);
  streaming_.store(false);
}

void FakeAudioServer::Stream(ma_device* device) {
  const uint32_t period = device->playback.internalPeriodSizeInFrames;
  const std::chrono::nanoseconds pace{
      static_cast<int64_t>(period) * kNsPerSecond / (kRate * kSpeedup)
  };
  while (Live(device)) {
    if (drop_.exchange(false)) return;
    if (StreamDead()) {
      if (!freeze_dead_.load()) return;
      std::this_thread::sleep_for(kFrozenPoll);
      continue;
    }
    if (slow_write_.load()) BlockInWrite();
    Pull(device, period);
    std::this_thread::sleep_for(pace);
  }
}

// A stop requested now still sees one more callback.
void FakeAudioServer::BlockInWrite() {
  blocked_in_write_.store(true);
  std::this_thread::sleep_for(kSlowWrite);
  blocked_in_write_.store(false);
}

// Frames miniaudio already holds were rendered ahead, so the pull starts that
// far behind the engine clock.
void FakeAudioServer::Pull(ma_device* device, uint32_t frames) {
  const auto* engine = static_cast<const kitbag::Engine*>(device->pUserData);
  const uint64_t first =
      engine->frames_rendered() - device->playback.intermediaryBufferLen;
  if (!engine->is_running()) reader_absent_pulls_.fetch_add(1);
  const uint64_t expected = next_frame_.load();
  if (first < expected) went_backwards_.store(true);
  if (first > expected) {
    largest_skip_.store(std::max(largest_skip_.load(), first - expected));
  }
  const size_t before = kitbag_test::t_allocations;
  ma_device_handle_backend_data_callback(
      device,
      block_.data(),
      nullptr,
      frames
  );
  callback_allocations_.fetch_add(kitbag_test::t_allocations - before);
  for (uint64_t i = 0; i < frames && first + i < capture_.size(); ++i) {
    capture_[first + i] = block_[i * kChannels];
  }
  next_frame_.store(first + frames);
}

}  // namespace fake_server
