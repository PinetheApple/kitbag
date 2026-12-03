#include <cmath>

#include "metronome/metronome.h"
#include "metronome/metronome_internal.h"

namespace kitbag {

using metronome_detail::BeatRole;
using metronome_detail::BuiltInOrTick;
using metronome_detail::IsBuiltInSound;
using metronome_detail::IsOneOf;
using metronome_detail::kGridEpsilon;

void Metronome::SetCountInState(const Command& command) {
  if (IsOneOf(kCountInBarChoices, command.int_a)) {
    count_in_bars_ = command.int_a;
  }
  count_in_voice_.distinct = command.int_b != 0;
  if (IsBuiltInSound(command.int_c)) count_in_voice_.sound = command.int_c;
}

void Metronome::PauseRun() {
  const bool armed = count_in_armed_;
  StopRun();
  count_in_armed_ = armed;
}

void Metronome::ApplyHalt(Halt halt) {
  if (halt == Halt::kPause) {
    PauseRun();
  } else {
    StopRun();
  }
}

void Metronome::ArmCountIn() {
  counting_in_ = count_in_armed_ && count_in_bars_ != kCountInOff;
  count_in_armed_ = false;
  count_in_total_bars_ = counting_in_ ? count_in_bars_ : 0;
  count_in_beats_ = static_cast<double>(count_in_total_bars_ * beats_per_bar_);
}

void Metronome::CancelCountIn() {
  beat_position_ += count_in_beats_;
  counting_in_ = false;
  count_in_beats_ = 0.0;
  count_in_total_bars_ = 0;
}

double Metronome::AdvanceCountIn(
    double position,
    const BlockTempo& tempo,
    uint32_t sample_rate
) {
  // Summing beats_per_sample over a long count drifts; bar one snaps to the
  // nearest sample so it matches a plain start there.
  if (position + tempo.beats_per_sample / 2.0 >= 0.0) {
    counting_in_ = false;
    beat_position_ = -tempo.latency_beats;
    return 0.0;
  }
  const auto beat = static_cast<int64_t>(std::floor(position + kGridEpsilon));
  if (position - tempo.beats_per_sample <
      static_cast<double>(beat) - kGridEpsilon) {
    const int64_t bar = beats_per_bar_;
    const auto in_bar = static_cast<int32_t>((beat % bar + bar) % bar);
    OnCountInBeat(in_bar, count_in_voice_, sample_rate);
  }
  return position;
}

void Metronome::OnCountInBeat(
    int32_t index,
    CountInVoice voice,
    uint32_t sample_rate
) {
  current_beat_.store(index, std::memory_order_relaxed);
  const bool downbeat = index == 0;
  const int sound =
      voice.distinct ? voice.sound : (downbeat ? accent_sound_ : normal_sound_);
  TriggerSound(BuiltInOrTick(sound), BeatRole(downbeat), sample_rate);
}

}  // namespace kitbag
