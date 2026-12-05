#ifndef KITBAG_RT_FRAME_CLOCK_H
#define KITBAG_RT_FRAME_CLOCK_H

#include <atomic>
#include <cstdint>

namespace kitbag {

class FrameClock {
 public:
  constexpr explicit FrameClock(uint64_t fixed) : fixed_(fixed) {}

  static FrameClock Reading(
      const std::atomic<uint64_t>& frames,
      const std::atomic<bool>* reader_running = nullptr
  ) {
    FrameClock clock(0);
    clock.frames_ = &frames;
    clock.reader_running_ = reader_running;
    return clock;
  }

  // seq_cst with the engine's running stores and RtPublisher's swap: read after
  // the swap, false means no callback started since can see the old payload.
  bool ReaderRunning() const {
    return reader_running_ != nullptr &&
           reader_running_->load(std::memory_order_seq_cst);
  }

  uint64_t Now() const {
    return frames_ != nullptr ? frames_->load(std::memory_order_seq_cst)
                              : fixed_;
  }

 private:
  const std::atomic<uint64_t>* frames_ = nullptr;
  const std::atomic<bool>* reader_running_ = nullptr;
  uint64_t fixed_;
};

}  // namespace kitbag

#endif  // KITBAG_RT_FRAME_CLOCK_H
