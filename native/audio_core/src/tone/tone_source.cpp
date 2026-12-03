#include "tone/tone_source.h"

#include <algorithm>

#include "tone/tone_math.h"

namespace kitbag {

void ToneSources::Init(double sample_rate) {
  sample_rate_ = sample_rate;
  for (auto& slot : players_) {
    for (SamplePlayer& player : slot) player.Init(sample_rate);
  }
  SetTimbre(KB_TONE_TIMBRE_SINE);
  Snap();
}

ToneSources::Source ToneSources::Wanted() const {
  if (timbre_ == KB_TONE_TIMBRE_PAD) return {Kind::kPad, now_.slot, 0, 0};
  const BankView& view = banks_[timbre_];
  if (view.bank == nullptr) return {Kind::kAdditive, now_.slot, 0, 0};
  const Source sample{Kind::kSample, now_.slot, timbre_, view.generation};
  if (sample == now_) return sample;
  return {Kind::kSample, 1 - now_.slot, timbre_, view.generation};
}

void ToneSources::UseBanks(const Banks& banks) {
  banks_ = banks;
}

void ToneSources::Strike(int32_t tone) {
  players_[now_.slot][tone].Strike(banks_[timbre_].bank);
}

void ToneSources::StrikeSlot(int32_t slot) {
  for (SamplePlayer& player : players_[slot]) {
    player.Strike(banks_[timbre_].bank);
  }
}

bool ToneSources::AdditiveAudible() const {
  return now_.kind == Kind::kAdditive ||
         (blend_ < 1.0 && fading_.kind == Kind::kAdditive);
}

void ToneSources::SetTimbre(int32_t timbre) {
  timbre_ = timbre;
  partials_.Retarget(tone::kTimbreTable[timbre]);
  if (!AdditiveAudible()) partials_.Finish();
}

void ToneSources::Snap() {
  partials_.Finish();
  now_ = Wanted();
  blend_ = 1.0;
  StrikeSlot(now_.slot);
  TuneAll(now_);
}

void ToneSources::Tune(int32_t tone, double hz) {
  hz_[tone] = hz;
  increment_[tone] = hz / sample_rate_;
  partial_limit_[tone] =
      tone::PartialsBelowNyquist(hz, sample_rate_, tone::kPartials);
  TuneSource(now_, tone);
  if (blend_ < 1.0) TuneSource(fading_, tone);
}

// Only audible sources follow a glide; one becoming audible catches up here.
void ToneSources::TuneAll(const Source& source) {
  for (int32_t t = 0; t < tone::kMaxChordTones; ++t) TuneSource(source, t);
}

void ToneSources::TuneSource(const Source& source, int32_t tone) {
  if (source.kind == Kind::kPad) pads_[tone].Tune(hz_[tone], sample_rate_);
  if (source.kind == Kind::kSample) {
    players_[source.slot][tone].Tune(hz_[tone]);
  }
}

void ToneSources::BeginFade(const Source& to) {
  fading_ = now_;
  now_ = to;
  const bool cut = fading_.kind == Kind::kSample && to.timbre != fading_.timbre;
  blend_ = cut ? 1.0 : 0.0;
  TuneAll(now_);
}

// Tones that stay in their zone continue unchanged in the other slot, so the
// crossfade between the two is silent for them.
void ToneSources::ContinueInOtherSlot() {
  const int32_t other = 1 - now_.slot;
  for (size_t t = 0; t < players_[other].size(); ++t) {
    players_[other][t].Continue(players_[now_.slot][t]);
  }
  BeginFade({Kind::kSample, other, now_.timbre, now_.generation});
}

void ToneSources::Step(double ramp_step) {
  partials_.Step(ramp_step);
  if (blend_ < 1.0) {
    blend_ = std::min(1.0, blend_ + ramp_step);
    return;
  }
  const Source wanted = Wanted();
  if (!(wanted == now_)) {
    if (wanted.kind == Kind::kSample) StrikeSlot(wanted.slot);
    BeginFade(wanted);
    return;
  }
  if (now_.kind != Kind::kSample) return;
  for (const SamplePlayer& player : players_[now_.slot]) {
    if (player.left_zone()) return ContinueInOtherSlot();
  }
}

double ToneSources::Sample(int32_t tone) {
  if (blend_ >= 1.0) return Render(now_, tone);
  return Render(fading_, tone) * (1.0 - blend_) + Render(now_, tone) * blend_;
}

double ToneSources::Render(const Source& source, int32_t tone) {
  switch (source.kind) {
    case Kind::kPad:
      return pads_[tone].Next();
    case Kind::kSample:
      return players_[source.slot][tone].Next();
    case Kind::kAdditive:
      return Additive(tone);
  }
  return 0.0;
}

double ToneSources::Additive(int32_t tone) {
  const double sum = tone::HarmonicSum(
      phase_[tone],
      partials_.now.data(),
      partial_limit_[tone]
  );
  tone::AdvancePhase(phase_[tone], increment_[tone]);
  return sum;
}

}  // namespace kitbag
