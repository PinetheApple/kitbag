#ifndef KITBAG_TOOLS_RT_FAKE_AUDIO_SERVER_H
#define KITBAG_TOOLS_RT_FAKE_AUDIO_SERVER_H

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <thread>
#include <vector>

#include "miniaudio.h"

namespace fake_server {

constexpr uint32_t kPeriodFrames = 256;
constexpr uint32_t kWidePeriodFrames = 7 * kPeriodFrames;

// kWorker runs miniaudio's worker thread, like PulseAudio and ALSA; kAsync
// streams on a thread the backend owns, like AAudio.
enum class Threading { kWorker, kAsync };

// A miniaudio custom backend standing in for the platform audio server: a
// stream opened under one server generation cannot start under the next.
class FakeAudioServer {
 public:
  FakeAudioServer(size_t capture_frames, Threading threading);
  ~FakeAudioServer();

  FakeAudioServer(const FakeAudioServer&) = delete;
  FakeAudioServer& operator=(const FakeAudioServer&) = delete;

  bool ok() const {
    return ok_;
  }
  ma_context* context() {
    return &context_;
  }
  void Kill();
  void Freeze();
  void DropStream() {
    drop_.store(true);
  }
  void set_down(bool down) {
    down_.store(down);
  }
  void set_wide(bool wide) {
    wide_.store(wide);
  }
  void set_slow_write(bool slow) {
    slow_write_.store(slow);
  }
  bool blocked_in_write() const {
    return blocked_in_write_.load();
  }
  bool streaming() const {
    return streaming_.load();
  }
  int inits() const {
    return inits_.load();
  }
  int starts() const {
    return starts_.load();
  }
  bool went_backwards() const {
    return went_backwards_.load();
  }
  uint64_t largest_skip() const {
    return largest_skip_.load();
  }
  int reader_absent_pulls() const {
    return reader_absent_pulls_.load();
  }
  size_t callback_allocations() const {
    return callback_allocations_.load();
  }
  // Indexed by engine frame; a block rendered but dropped at a teardown stays silent.
  std::vector<float> Capture() const;

 private:
  static FakeAudioServer* Self(ma_device* device);
  static ma_result OnContextInit(
      ma_context* context,
      const ma_context_config* config,
      ma_backend_callbacks* callbacks
  );
  static ma_result OnDeviceInit(
      ma_device* device,
      const ma_device_config* config,
      ma_device_descriptor* playback,
      ma_device_descriptor* capture
  );
  static ma_result OnDeviceStart(ma_device* device);
  static ma_result OnDeviceStop(ma_device* device);
  static ma_result OnDeviceUninit(ma_device* device);
  static ma_result OnDataLoop(ma_device* device);
  static bool Live(ma_device* device);
  bool StreamDead() const;
  void RunStream(ma_device* device);
  void Stream(ma_device* device);
  void JoinStream();
  void BlockInWrite();
  void Pull(ma_device* device, uint32_t frames);

  ma_context context_{};
  bool ok_ = false;
  Threading threading_;
  std::thread stream_thread_;
  std::atomic<int> generation_{1};
  std::atomic<int> stream_generation_{0};
  std::atomic<bool> down_{false};
  std::atomic<bool> wide_{false};
  std::atomic<bool> freeze_dead_{false};
  std::atomic<bool> drop_{false};
  std::atomic<bool> slow_write_{false};
  std::atomic<bool> blocked_in_write_{false};
  std::atomic<bool> streaming_{false};
  std::atomic<int> inits_{0};
  std::atomic<int> starts_{0};
  std::atomic<uint64_t> next_frame_{0};
  std::atomic<bool> went_backwards_{false};
  std::atomic<uint64_t> largest_skip_{0};
  std::atomic<size_t> callback_allocations_{0};
  std::atomic<int> reader_absent_pulls_{0};
  std::vector<float> block_;
  std::vector<float> capture_;
};

}  // namespace fake_server

#endif  // KITBAG_TOOLS_RT_FAKE_AUDIO_SERVER_H
