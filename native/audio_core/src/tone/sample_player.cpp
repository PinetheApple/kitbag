#include "tone/sample_player.h"

#include <cmath>

#include "tuner/tuning_mode.h"
#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr double kPcmScale = 1.0 / 32768.0;
constexpr double kZoneHysteresisSemitones = 0.5;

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
double MidiAtA440(double hz) {
  return tuning_rules::MidiForHz(hz, TuningMode::kDefaultA4Hz);
}

}  // namespace

void SamplePlayer::Init(double sample_rate) {
  sample_rate_ = sample_rate;
}

void SamplePlayer::Strike(const SampleBank* bank) {
  bank_ = bank;
  struck_ = true;
}

void SamplePlayer::Continue(const SamplePlayer& from) {
  *this = from;
  if (!struck_ && zone_ != nullptr) MoveToNearestZone();
}

void SamplePlayer::Tune(double hz) {
  hz_ = hz;
  UpdateIncrement();
  left_zone_ = LeftZone();
}

const SampleZone* SamplePlayer::NearestZone() const {
  const double midi = MidiAtA440(hz_);
  const SampleZone* nearest = &bank_->zones[0];
  for (const SampleZone& zone : bank_->zones) {
    if (std::fabs(zone.pitch_midi - midi) <
        std::fabs(nearest->pitch_midi - midi)) {
      nearest = &zone;
    }
  }
  return nearest;
}

bool SamplePlayer::LeftZone() const {
  if (zone_ == nullptr || struck_) return false;
  const double midi = MidiAtA440(hz_);
  const double from_zone = std::fabs(zone_->pitch_midi - midi);
  const double from_nearest = std::fabs(NearestZone()->pitch_midi - midi);
  return from_zone - from_nearest > kZoneHysteresisSemitones;
}

void SamplePlayer::UpdateIncrement() {
  if (zone_ == nullptr) return;
  const double recorded_hz =
      tuning_rules::HzForMidi(zone_->pitch_midi, TuningMode::kDefaultA4Hz);
  increment_ =
      std::fmin(kMaxReadRate, hz_ / recorded_hz * zone_->rate / sample_rate_);
}

void SamplePlayer::Restart() {
  zone_ = NearestZone();
  left_zone_ = false;
  struck_ = false;
  position_ = 0.0;
  UpdateIncrement();
}

// The new zone takes over at the same time into its recording, folded into
// its loop when it is shorter, so the note carries on rather than restarting.
void SamplePlayer::MoveToNearestZone() {
  zone_ = NearestZone();
  left_zone_ = false;
  const double loop_start = zone_->loop_start;
  const double loop_length = zone_->loop_end - loop_start;
  if (position_ >= zone_->loop_end) {
    position_ = loop_start + std::fmod(position_ - loop_start, loop_length);
  }
  UpdateIncrement();
}

double SamplePlayer::Next() {
  if (bank_ == nullptr || bank_->zones.empty()) return 0.0;
  if (struck_) Restart();
  const auto index = static_cast<uint32_t>(position_);
  const double sample =
      Interpolate(&zone_->frames[index + kLeadFrames], position_ - index) *
      kPcmScale;
  position_ += increment_;
  const double wrap_at = zone_->loop_end + 1.0;
  if (position_ >= wrap_at) position_ -= zone_->loop_end - zone_->loop_start;
  return sample;
}

}  // namespace kitbag
