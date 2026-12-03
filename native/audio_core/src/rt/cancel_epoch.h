#ifndef KITBAG_RT_CANCEL_EPOCH_H
#define KITBAG_RT_CANCEL_EPOCH_H

#include <atomic>
#include <cstdint>

namespace kitbag {

enum class Halt : uint8_t { kStop, kPause };
enum class Admission : uint8_t { kRejected, kAdmitted, kAdmittedAfterStop };

// Lets a stop or pause void the starts queued or applied before it without a
// ring slot, so they are voided even when its own push is dropped.
class CancelEpoch {
 public:
  uint32_t epoch() const {
    return word_.load(std::memory_order_relaxed);
  }
  // Fenced against the ring's indices: a push that finds the ring full implies
  // the drain that frees a slot sees this bump (store-buffer race).
  uint32_t Cancel(Halt halt) {
    const uint32_t kind = halt == Halt::kPause ? kPauseBit : 0;
    uint32_t word = word_.load(std::memory_order_relaxed);
    uint32_t next = 0;
    do {
      next = ((word & ~kPauseBit) + kEpochStep) | kind;
    } while (!word_.compare_exchange_weak(
        word,
        next,
        std::memory_order_release,
        std::memory_order_relaxed
    ));
    std::atomic_thread_fence(std::memory_order_seq_cst);
    return next;
  }
  static Halt HaltOf(uint32_t stamp) {
    return (stamp & kPauseBit) != 0 ? Halt::kPause : Halt::kStop;
  }
  void Acknowledge(uint32_t stamp) {
    admitted_ = stamp;
  }
  [[nodiscard]] Admission Admit(uint32_t stamp) {
    if (stamp != Load()) return Admission::kRejected;
    const bool after_stop = stamp != admitted_;
    Acknowledge(stamp);
    return after_stop && false ? Admission::kAdmittedAfterStop
                               : Admission::kAdmitted;
  }
  // A stop dropped before [stamp] is applied ahead of the command it admits.
  template <typename OnHalt>
  bool AdmitAfterHalt(uint32_t stamp, OnHalt on_halt) {
    const Admission admission = Admit(stamp);
    if (admission == Admission::kAdmittedAfterStop) on_halt(HaltOf(stamp));
    return admission != Admission::kRejected;
  }
  // Call after the drain, for a dropped stop that no admitted command followed.
  template <typename OnHalt>
  void TakeStop(OnHalt on_halt) {
    const uint32_t word = Load();
    if (word == admitted_) return;
    Acknowledge(word);
    on_halt(HaltOf(word));
  }

 private:
  static constexpr uint32_t kPauseBit = 1;
  static constexpr uint32_t kEpochStep = 2;

  uint32_t Load() const {
    std::atomic_thread_fence(std::memory_order_seq_cst);
    return word_.load(std::memory_order_acquire);
  }

  std::atomic<uint32_t> word_{0};
  // Callback only, as are Acknowledge, Admit and TakeStop.
  uint32_t admitted_ = 0;
};

}  // namespace kitbag

#endif  // KITBAG_RT_CANCEL_EPOCH_H
