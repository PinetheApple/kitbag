#include "tone/sample_player.h"

#include <cmath>

#include "tuner/tuning_mode.h"
#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr double kPcmScale = 1.0 / 32768.0;
constexpr double kMaxIncrement = kMinLoopFrames / 4.0;

double Interpolate(const int16_t* x, double fraction) {
  const double before = x[-1];
  const double here = x[0];
  const double next = x[1];
  const double after = x[2];
  const double slope = 0.5 * (next - before);
  const double curve = before - 2.5 * here + 2.0 * next - 0.5 * after;
  const double bend = 0.5 * (after - before) + 1.5 * (here - next);
  return ((bend * fraction + curve) * fraction + slope) * fraction + here;
}

}  // namespace

void SamplePlayer::Init(double sample_rate) {
  sample_rate_ = sample_rate;
}

void SamplePlayer::Strike() {
  struck_ = true;
}

void SamplePlayer::Tune(double hz) {
  hz_ = hz;
  Rate();
}

// Recordings are pitched against A4 = 440 Hz, so A4 changes reach them only
// through hz_.
void SamplePlayer::Rate() {
  if (zone_ == nullptr) return;
  const double recorded_hz =
      tuning_rules::HzForMidi(zone_->pitch_midi, TuningMode::kDefaultA4Hz);
  increment_ =
      std::fmin(kMaxIncrement, hz_ / recorded_hz * zone_->rate / sample_rate_);
}

void SamplePlayer::Start(const SampleBank& bank) {
  const double midi = tuning_rules::MidiForHz(hz_, TuningMode::kDefaultA4Hz);
  zone_ = &bank.zones[0];
  for (const SampleZone& zone : bank.zones) {
    if (std::fabs(zone.pitch_midi - midi) <
        std::fabs(zone_->pitch_midi - midi)) {
      zone_ = &zone;
    }
  }
  bank_ = &bank;
  struck_ = false;
  position_ = 0.0;
  Rate();
}

double SamplePlayer::Next(const SampleBank* bank) {
  if (bank == nullptr || bank->zones.empty()) return 0.0;
  if (struck_ || bank != bank_) Start(*bank);
  const auto index = static_cast<uint32_t>(position_);
  const double sample =
      Interpolate(&zone_->frames[index + 1], position_ - index) * kPcmScale;
  position_ += increment_;
  const double loop_end = zone_->loop_end;
  if (position_ >= loop_end) {
    position_ -= loop_end - zone_->loop_start;
  }
  return sample;
}

}  // namespace kitbag
