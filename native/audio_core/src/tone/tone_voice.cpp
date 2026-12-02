#include "tone/tone_voice.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>

#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr double kTau = 2.0 * std::numbers::pi;
constexpr double kAttackSeconds = 0.015;
constexpr double kReleaseSeconds = 0.06;
constexpr double kRampSeconds = 0.03;

}  // namespace

void ToneVoice::Crossfade::Retarget(const tone::Partials& target) {
  from = now;
  to = target;
  progress = 0.0;
}

void ToneVoice::Crossfade::Step(double step) {
  if (progress >= 1.0) return;
  progress = std::min(1.0, progress + step);
  for (size_t i = 0; i < now.size(); ++i) {
    now[i] = from[i] + (to[i] - from[i]) * progress;
  }
}

void ToneVoice::Crossfade::Finish() {
  now = to;
  progress = 1.0;
}

void ToneVoice::Init(double sample_rate) {
  sample_rate_ = sample_rate;
  nyquist_hz_ = sample_rate / 2.0;
  ramp_step_ = 1.0 / (kRampSeconds * sample_rate);
  attack_step_ = 1.0 / (kAttackSeconds * sample_rate);
  release_step_ = 1.0 / (kReleaseSeconds * sample_rate);
  detune_step_ = KB_TONE_DETUNE_CENTS_PER_SECOND / sample_rate;
  partials_.Retarget(tone::kTimbreTable[KB_TONE_TIMBRE_SINE]);
  RetargetGains();
  SnapToTargets();
}

void ToneVoice::Begin(uint32_t token, uint64_t hold_frames) {
  if (!sounding()) SnapToTargets();
  gate_ = true;
  hold_frames_ = hold_frames;
  token_ = token;
}

void ToneVoice::Stop() {
  gate_ = false;
}

void ToneVoice::SetA4(double a4_hz) {
  a4_hz_ = a4_hz;
  retune_ = true;
}

void ToneVoice::SetNote(int32_t midi_note) {
  note_ = midi_note;
  retune_ = true;
}

void ToneVoice::SetInterval(int32_t interval) {
  interval_ = interval;
  retune_ = true;
}

void ToneVoice::SetVoicing(int32_t voicing) {
  voicing_ = voicing;
  retune_ = true;
  RetargetGains();
}

void ToneVoice::SetTimbre(int32_t timbre) {
  partials_.Retarget(tone::kTimbreTable[timbre]);
}

void ToneVoice::SetFineCents(double cents) {
  fine_cents_ = cents;
  retune_ = true;
}

void ToneVoice::SetDetuneCents(double cents) {
  detune_target_ = cents;
}

void ToneVoice::SetLevel(double level) {
  level_ = level;
  RetargetGains();
}

void ToneVoice::RetargetGains() {
  const int32_t tones = tone::kVoicingTable[voicing_].tones;
  tone::Partials target{};
  for (int32_t t = 0; t < tones; ++t) target[t] = level_ / tones;
  gains_.Retarget(target);
}

// A silent voice starts on its targets: a trainer's detuned note must not glide
// in from the last one.
void ToneVoice::SnapToTargets() {
  detune_cents_ = detune_target_;
  gains_.Finish();
  partials_.Finish();
  retune_ = true;
}

void ToneVoice::Retune() {
  const double cents = fine_cents_ + detune_cents_;
  const double root_hz = tuning_rules::HzForMidi(
                             note_ + cents / tuning_rules::kCentsPerSemitone,
                             a4_hz_
                         ) *
                         tone::IntervalRatio(interval_);
  const tone::Voicing& voicing = tone::kVoicingTable[voicing_];
  for (int32_t t = 0; t < tone::kMaxChordTones; ++t) {
    const double hz = root_hz * tone::IntervalRatio(voicing.intervals[t]);
    increment_[t] = hz / sample_rate_;
    const double below_nyquist = std::floor(nyquist_hz_ / hz);
    partial_limit_[t] = static_cast<int32_t>(
        std::clamp(below_nyquist, 0.0, static_cast<double>(tone::kPartials))
    );
  }
  retune_ = false;
}

void ToneVoice::StepEnvelope() {
  if (gate_ && hold_frames_ != kSustain) {
    if (hold_frames_ == 0) {
      gate_ = false;
    } else {
      --hold_frames_;
    }
  }
  envelope_ = gate_ ? std::min(1.0, envelope_ + attack_step_)
                    : std::max(0.0, envelope_ - release_step_);
}

void ToneVoice::StepDetune() {
  if (detune_cents_ == detune_target_) return;
  const double gap = detune_target_ - detune_cents_;
  detune_cents_ += std::clamp(gap, -detune_step_, detune_step_);
  retune_ = true;
}

void ToneVoice::StepControls() {
  StepEnvelope();
  StepDetune();
  gains_.Step(ramp_step_);
  partials_.Step(ramp_step_);
  if (retune_) Retune();
}

double ToneVoice::ToneSample(int32_t tone) const {
  if (partial_limit_[tone] == 0) return 0.0;
  const double theta = kTau * phase_[tone];
  const double sine = std::sin(theta);
  const double twice_cos = 2.0 * std::cos(theta);
  double previous = 0.0;
  double current = sine;
  double sum = partials_.now[0] * sine;
  for (int32_t k = 1; k < partial_limit_[tone]; ++k) {
    const double next = twice_cos * current - previous;
    previous = current;
    current = next;
    sum += partials_.now[k] * current;
  }
  return sum;
}

double ToneVoice::NextSample() {
  double sum = 0.0;
  for (int32_t t = 0; t < tone::kMaxChordTones; ++t) {
    if (gains_.now[t] > 0.0) sum += gains_.now[t] * ToneSample(t);
    phase_[t] += increment_[t];
    if (phase_[t] >= 1.0) phase_[t] -= 1.0;
  }
  return sum * envelope_;
}

void ToneVoice::Render(float* output, uint32_t frame_count, uint32_t channels) {
  for (uint32_t frame = 0; frame < frame_count && sounding(); ++frame) {
    StepControls();
    const auto sample = static_cast<float>(NextSample());
    float* out = output + static_cast<size_t>(frame) * channels;
    for (uint32_t c = 0; c < channels; ++c) out[c] += sample;
  }
  if (!sounding() && token_ != kNoToken) {
    ended_token_ = token_;
    token_ = kNoToken;
  }
}

uint32_t ToneVoice::TakeEndedToken() {
  const uint32_t ended = ended_token_;
  ended_token_ = kNoToken;
  return ended;
}

}  // namespace kitbag
