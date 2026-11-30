#ifndef KITBAG_RT_CANCEL_EPOCH_H
#define KITBAG_RT_CANCEL_EPOCH_H

#include <atomic>
#include <cstdint>

namespace kitbag {

// Lets a stop or pause void the starts queued before it without a ring slot,
// so they are voided even when its own push is dropped.
class CancelEpoch {
 public:
  uint32_t epoch() const {
    return epoch_.load(std::memory_order_relaxed);
  }
  // Fenced against the ring's indices: a push that finds the ring full implies
  // the drain that frees a slot sees this bump (store-buffer race).
  void Cancel() {
    epoch_.fetch_add(1, std::memory_order_release);
    std::atomic_thread_fence(std::memory_order_seq_cst);
  }
  bool Cancelled(uint32_t stamp) const {
    std::atomic_thread_fence(std::memory_order_seq_cst);
    return stamp != epoch_.load(std::memory_order_acquire);
  }

 private:
  std::atomic<uint32_t> epoch_{0};
};

}  // namespace kitbag

#endif  // KITBAG_RT_CANCEL_EPOCH_H
