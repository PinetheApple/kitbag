#ifndef KITBAG_RT_CANCEL_EPOCH_H
#define KITBAG_RT_CANCEL_EPOCH_H

#include <atomic>
#include <cstdint>

namespace kitbag {

// Lets a stop or pause void the starts queued or applied before it without a
// ring slot, so they are voided even when its own push is dropped.
class CancelEpoch {
 public:
  uint32_t epoch() const {
    return epoch_.load(std::memory_order_relaxed);
  }
  // Fenced against the ring's indices: a push that finds the ring full implies
  // the drain that frees a slot sees this bump (store-buffer race).
  uint32_t Cancel(bool holds = false) {
    holds_.store(holds, std::memory_order_relaxed);
    const uint32_t next = epoch_.fetch_add(1, std::memory_order_release) + 1;
    std::atomic_thread_fence(std::memory_order_seq_cst);
    return next;
  }
  bool Cancelled(uint32_t stamp) const {
    std::atomic_thread_fence(std::memory_order_seq_cst);
    return stamp != epoch_.load(std::memory_order_acquire);
  }
  // A stop's own command admits its stamp too, so TakeStop skips a stop applied.
  bool Admit(uint32_t stamp) {
    if (Cancelled(stamp)) return false;
    admitted_ = stamp;
    return true;
  }
  // Call after the drain: true when a stop came after the last admitted start,
  // so playback it began must end even though the stop's command was dropped.
  bool TakeStop() {
    if (!Cancelled(admitted_)) return false;
    admitted_ = epoch_.load(std::memory_order_acquire);
    return true;
  }
  bool latest_holds() const {
    return holds_.load(std::memory_order_relaxed);
  }

 private:
  std::atomic<uint32_t> epoch_{0};
  std::atomic<bool> holds_{false};
  // Callback only, as are Admit and TakeStop.
  uint32_t admitted_ = 0;
};

}  // namespace kitbag

#endif  // KITBAG_RT_CANCEL_EPOCH_H
