#include "rt/fake_audio_server.h"

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdlib>
#include <new>
#include <thread>

#include "engine.h"

namespace {

thread_local size_t t_allocations = 0;

constexpr uint32_t kChannels = 2;
constexpr uint32_t kRate = 48000;
constexpr uint32_t kPeriods = 2;
constexpr int64_t kSpeedup = 5;
constexpr int64_t kNsPerSecond = 1000000000;
constexpr std::chrono::milliseconds kFrozenPoll{1};

void* CountedNew(size_t size) {
  ++t_allocations;
  void* block = std::malloc(size == 0 ? 1 : size);
  if (block == nullptr) throw std::bad_alloc();
  return block;
}

}  // namespace

void* operator new(size_t size) {
  return CountedNew(size);
}
void* operator new[](size_t size) {
  return CountedNew(size);
}
void operator delete(void* ptr) noexcept {
  std::free(ptr);
}
void operator delete[](void* ptr) noexcept {
  std::free(ptr);
}
void operator delete(void* ptr, size_t) noexcept {
  std::free(ptr);
}
void operator delete[](void* ptr, size_t) noexcept {
  std::free(ptr);
}

namespace fake_server {

FakeAudioServer::FakeAudioServer(size_t capture_frames)
    : block_(static_cast<size_t>(kWidePeriodFrames) * kChannels) {
  capture_.resize(capture_frames);
  ma_context_config config = ma_context_config_init();
  config.pUserData = this;
  config.custom.onContextInit = OnContextInit;
  const ma_backend backends[] = {ma_backend_custom};
  ok_ = ma_context_init(backends, 1, &config, &context_) == MA_SUCCESS;
}

FakeAudioServer::~FakeAudioServer() {
  if (ok_) ma_context_uninit(&context_);
}

void FakeAudioServer::Kill(bool silently) {
  freeze_dead_.store(silently);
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
  (void)context;
  (void)config;
  callbacks->onDeviceInit = OnDeviceInit;
  callbacks->onDeviceUninit = OnDeviceUninit;
  callbacks->onDeviceStart = OnDeviceStart;
  callbacks->onDeviceStop = OnDeviceStop;
  callbacks->onDeviceDataLoop = OnDataLoop;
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
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceStop(ma_device* device) {
  (void)device;
  return MA_SUCCESS;
}

ma_result FakeAudioServer::OnDeviceUninit(ma_device* device) {
  (void)device;
  return MA_SUCCESS;
}

bool FakeAudioServer::StreamDead() const {
  return stream_generation_.load() != generation_.load();
}

ma_result FakeAudioServer::OnDataLoop(ma_device* device) {
  FakeAudioServer* self = Self(device);
  const uint32_t period = device->playback.internalPeriodSizeInFrames;
  const std::chrono::nanoseconds pace{
      static_cast<int64_t>(period) * kNsPerSecond / (kRate * kSpeedup)
  };
  while (ma_device_get_state(device) == ma_device_state_started) {
    if (self->drop_.exchange(false)) return MA_SUCCESS;
    if (self->StreamDead()) {
      if (!self->freeze_dead_.load()) return MA_SUCCESS;
      std::this_thread::sleep_for(kFrozenPoll);
      continue;
    }
    self->Pull(device, period);
    std::this_thread::sleep_for(pace);
  }
  return MA_SUCCESS;
}

// Frames miniaudio already holds were rendered ahead, so the pull starts that
// far behind the engine clock.
void FakeAudioServer::Pull(ma_device* device, uint32_t frames) {
  const auto* engine = static_cast<const kitbag::Engine*>(device->pUserData);
  const uint64_t first =
      engine->frames_rendered() - device->playback.intermediaryBufferLen;
  const uint64_t expected = next_frame_.load();
  if (first < expected) went_backwards_.store(true);
  if (first > expected) {
    largest_skip_.store(std::max(largest_skip_.load(), first - expected));
  }
  const size_t before = t_allocations;
  ma_device_handle_backend_data_callback(
      device,
      block_.data(),
      nullptr,
      frames
  );
  callback_allocations_.fetch_add(t_allocations - before);
  for (uint64_t i = 0; i < frames && first + i < capture_.size(); ++i) {
    capture_[first + i] = block_[i * kChannels];
  }
  next_frame_.store(first + frames);
}

}  // namespace fake_server
