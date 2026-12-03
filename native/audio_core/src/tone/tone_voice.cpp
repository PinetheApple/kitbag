#include "tone/tone_voice.h"

#include <algorithm>
#include <cmath>

#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr double kSettledGap = 1e-6;
constexpr double kDipSeconds = 0.005;
constexpr double kRampSeconds = 0.03;

}  // namespace

void ToneVoice::Init(double sample_rate, int32_t voice) {
  sample_rate_ = sample_rate;
  holds_peak_ = voice == KB_TONE_VOICE_DRONE;
  ramp_step_ = 1.0 / (kRampSeconds * sample_rate);
  TakeEnvelope(KB_TONE_TIMBRE_SINE);
  dip_rate_ = 1.0 / (kDipSeconds * sample_rate);
  detune_step_ = KB_TONE_DETUNE_CENTS_PER_SECOND / sample_rate;
  sources_.Init(sample_rate);
  RetargetGains();
  SnapToTargets();
}

void ToneVoice::Begin(uint32_t token, uint64_t hold_frames, bool articulate) {
  if (!sounding()) {
    Adopt();
    SnapToTargets();
  } else if (articulate) {
    dipping_ = true;
    dip_step_ = envelope_ * dip_rate_;
  }
  if (!gate_) attacking_ = true;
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
  next_.note = midi_note;
  AdoptIfSilent();
}

void ToneVoice::SetInterval(int32_t interval) {
  next_.interval = interval;
  AdoptIfSilent();
}

void ToneVoice::SetVoicing(int32_t voicing) {
  next_.voicing = voicing;
  AdoptIfSilent();
}

void ToneVoice::SetFineCents(double cents) {
  next_.fine_cents = cents;
  AdoptIfSilent();
}

void ToneVoice::SetTimbre(int32_t timbre) {
  sources_.SetTimbre(timbre);
  TakeEnvelope(timbre);
}

void ToneVoice::TakeEnvelope(int32_t timbre) {
  const tone::Envelope& envelope = tone::kEnvelopeTable[timbre];
  attack_step_ = 1.0 / (envelope.attack_seconds * sample_rate_);
  decay_rate_ = -std::expm1(-1.0 / (envelope.decay_seconds * sample_rate_));
  sustain_level_ = envelope.sustain;
  release_step_ = 1.0 / (envelope.release_seconds * sample_rate_);
}

void ToneVoice::SetDetuneTarget(double cents) {
  detune_target_ = cents;
  if (!snap_detune_ || detune_cents_ == cents) return;
  detune_cents_ = cents;
  retune_ = true;
}

void ToneVoice::SetLevel(double level) {
  level_ = level;
  RetargetGains();
}

void ToneVoice::AdoptIfSilent() {
  if (!sounding()) Adopt();
}

void ToneVoice::Adopt() {
  if (pitch_ == next_) return;
  const bool revoiced = pitch_.voicing != next_.voicing;
  pitch_ = next_;
  retune_ = true;
  if (revoiced) RetargetGains();
}

void ToneVoice::RetargetGains() {
  const int32_t tones = tone::kVoicingTable[pitch_.voicing].tones;
  Gains target{};
  for (int32_t t = 0; t < tones; ++t) {
    target[t] = level_ / tones;
    if (gains_.now[t] == 0.0) sources_.Strike(t);
  }
  gains_.Retarget(target);
}

// A voice starting from silence takes its targets outright: a trainer's
// detuned note must not glide in from the last one.
void ToneVoice::SnapToTargets() {
  snap_detune_ = true;
  detune_cents_ = detune_target_;
  gains_.Finish();
  sources_.Snap();
  retune_ = true;
}

// Tones past the voicing keep their increment while they fade out, or a fading
// fifth would drop onto the root and comb with it.
void ToneVoice::Retune() {
  const double cents = pitch_.fine_cents + detune_cents_;
  const double root_hz =
      tuning_rules::HzForMidi(
          pitch_.note + cents / tuning_rules::kCentsPerSemitone,
          a4_hz_
      ) *
      tone::IntervalRatio(pitch_.interval);
  const tone::Voicing& voicing = tone::kVoicingTable[pitch_.voicing];
  for (int32_t t = 0; t < voicing.tones; ++t) {
    sources_.Tune(t, root_hz * tone::IntervalRatio(voicing.intervals[t]));
  }
  retune_ = false;
}

void ToneVoice::StepDip() {
  envelope_ = std::max(0.0, envelope_ - dip_step_);
  if (envelope_ > 0.0) return;
  dipping_ = false;
  attacking_ = true;
  Adopt();
  SnapToTargets();
}

// A held voice takes a pitch change on its next sample, after the whole drain,
// so a play queued behind it dips first; a releasing tail never bends.
void ToneVoice::StepEnvelope() {
  if (dipping_) return StepDip();
  if (gate_) Adopt();
  if (gate_ && hold_frames_ != kSustain) {
    if (hold_frames_ == 0) {
      gate_ = false;
    } else {
      --hold_frames_;
    }
  }
  if (gate_) {
    StepOpen();
  } else {
    envelope_ = std::max(0.0, envelope_ - release_step_);
  }
  if (!sounding()) Adopt();
}

// The decay glides toward its target from either side, so a timbre change
// mid-note moves the level without a step.
void ToneVoice::StepOpen() {
  if (attacking_) {
    envelope_ = std::min(1.0, envelope_ + attack_step_);
    attacking_ = envelope_ < 1.0;
    return;
  }
  const double target = holds_peak_ ? 1.0 : sustain_level_;
  envelope_ += (target - envelope_) * decay_rate_;
  if (std::fabs(target - envelope_) < kSettledGap) envelope_ = target;
}

void ToneVoice::StepDetune() {
  snap_detune_ = false;
  if (detune_cents_ == detune_target_) return;
  const double gap = detune_target_ - detune_cents_;
  detune_cents_ += std::clamp(gap, -detune_step_, detune_step_);
  retune_ = true;
}

void ToneVoice::StepControls() {
  StepEnvelope();
  StepDetune();
  gains_.Step(ramp_step_);
  sources_.Step(ramp_step_);
  if (retune_) Retune();
}

double ToneVoice::NextSample() {
  double sum = 0.0;
  for (int32_t t = 0; t < tone::kMaxChordTones; ++t) {
    if (gains_.now[t] > 0.0) sum += gains_.now[t] * sources_.Sample(t);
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
