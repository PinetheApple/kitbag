#include "tone/sample_player.h"

#include <cmath>
#include <limits>

#include "tuner/tuning_mode.h"
#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr double kPcmScale = 1.0 / 32768.0;
constexpr double kZoneHysteresisSemitones = 0.25;
constexpr double kNoBound = std::numeric_limits<double>::infinity();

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

// Recordings are pitched against A4 = 440 Hz, so A4 changes reach them only
// through the target frequency.
double HzAtA440(double midi) {
  return tuning_rules::HzForMidi(midi, TuningMode::kDefaultA4Hz);
}

}  // namespace

void SamplePlayer::Init(double sample_rate) {
  sample_rate_ = sample_rate;
}

void SamplePlayer::Strike(const SampleBank* bank) {
  bank_ = bank;
  struck_ = true;
  left_zone_ = false;
}

void SamplePlayer::Continue(const SamplePlayer& from) {
  *this = from;
  if (!struck_ && zone_ != nullptr) MoveToNearestZone();
}

void SamplePlayer::Tune(double hz) {
  hz_ = hz;
  increment_ = std::fmin(kMaxReadRate, hz * frames_per_hz_);
  left_zone_ =
      zone_ != nullptr && !struck_ && (hz < stay_low_hz_ || hz > stay_high_hz_);
}

const SampleZone* SamplePlayer::NearestZone() const {
  const double midi = tuning_rules::MidiForHz(hz_, TuningMode::kDefaultA4Hz);
  const SampleZone* nearest = &bank_->zones[0];
  for (const SampleZone& zone : bank_->zones) {
    if (std::fabs(zone.pitch_midi - midi) <
        std::fabs(nearest->pitch_midi - midi)) {
      nearest = &zone;
    }
  }
  return nearest;
}

// The zone holds until the note passes the midpoint to a neighbour by the
// hysteresis, so retunes in between cost two compares, not a scan.
void SamplePlayer::PickZone() {
  zone_ = NearestZone();
  double below = -kNoBound;
  double above = kNoBound;
  for (const SampleZone& zone : bank_->zones) {
    const double pitch = zone.pitch_midi;
    if (pitch < zone_->pitch_midi && pitch > below) below = pitch;
    if (pitch > zone_->pitch_midi && pitch < above) above = pitch;
  }
  const double here = zone_->pitch_midi;
  stay_low_hz_ =
      std::isinf(below)
          ? 0.0
          : HzAtA440((below + here) / 2.0 - kZoneHysteresisSemitones);
  stay_high_hz_ =
      std::isinf(above)
          ? kNoBound
          : HzAtA440((above + here) / 2.0 + kZoneHysteresisSemitones);
  frames_per_hz_ = zone_->rate / sample_rate_ / HzAtA440(here);
  seconds_per_frame_ = 1.0 / zone_->rate;
  left_zone_ = false;
  Tune(hz_);
}

void SamplePlayer::Restart() {
  struck_ = false;
  PickZone();
  position_ = 0.0;
  elapsed_seconds_ = 0.0;
}

// The new zone resumes as far into its recording as the old one had read since
// the strike, folded into its own loop once past it, so nothing restarts.
void SamplePlayer::MoveToNearestZone() {
  PickZone();
  const double elapsed = elapsed_seconds_ * zone_->rate;
  const double loop_start = zone_->loop_start + 1.0;
  const double loop_length = zone_->loop_end - zone_->loop_start;
  position_ = elapsed;
  if (elapsed >= zone_->loop_end + 1.0) {
    position_ = loop_start + std::fmod(elapsed - loop_start, loop_length);
  }
}

double SamplePlayer::Next() {
  if (bank_ == nullptr || bank_->zones.empty()) return 0.0;
  if (struck_) Restart();
  const auto index = static_cast<uint32_t>(position_);
  const double sample =
      Interpolate(&zone_->frames[index + kLeadFrames], position_ - index) *
      kPcmScale;
  position_ += increment_;
  elapsed_seconds_ += increment_ * seconds_per_frame_;
  const double wrap_at = zone_->loop_end + 1.0;
  if (position_ >= wrap_at) position_ -= zone_->loop_end - zone_->loop_start;
  return sample;
}

}  // namespace kitbag
