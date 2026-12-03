#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone/sample_player.h"
#include "tone/tone_source.h"
#include "tone_test_support.h"
#include "tuner/tuning_mode.h"
#include "tuner/tuning_rules.h"

namespace tone_test {

namespace {

using kitbag::SampleBank;
using kitbag::SamplePlayer;
using kitbag::SampleZone;
using kitbag::ToneSources;
using kitbag_test::Check;

constexpr double kFullScale = 32768.0;
constexpr double kTau = 6.283185307179586;

struct Layout {
  double pitch_midi;
  uint32_t loop_start;
  uint32_t loop_end;
  double rate = kRate;
};

double Hz(double midi) {
  return kitbag::tuning_rules::HzForMidi(
      midi,
      kitbag::TuningMode::kDefaultA4Hz
  );
}

template <typename Pcm>
SampleZone Zone(const Layout& layout, Pcm pcm) {
  SampleZone zone;
  zone.frames.assign(kitbag::kLeadFrames, 0);
  for (uint32_t i = 0; i < layout.loop_end; ++i) zone.frames.push_back(pcm(i));
  for (uint32_t i = 0; i < kitbag::kWrapFrames; ++i) {
    zone.frames.push_back(pcm(layout.loop_start + i));
  }
  zone.pitch_midi = layout.pitch_midi;
  zone.rate = layout.rate;
  zone.loop_start = layout.loop_start;
  zone.loop_end = layout.loop_end;
  return zone;
}

int16_t RecordingIndex(uint32_t i) {
  return static_cast<int16_t>(i);
}

SampleBank SineBank(const std::vector<double>& pitches) {
  constexpr uint32_t kPeriod = 100;
  constexpr double kAmplitude = 8000.0;
  SampleBank bank;
  for (const double pitch : pitches) {
    bank.zones.push_back(Zone({pitch, 1000, 2000}, [](uint32_t i) {
      return static_cast<int16_t>(
          std::lround(kAmplitude * std::sin(kTau * (i % kPeriod) / kPeriod))
      );
    }));
  }
  return bank;
}

double RunFrames(SamplePlayer& player, int32_t frames) {
  double last = 0.0;
  for (int32_t i = 0; i < frames; ++i) last = player.Next();
  return last;
}

double
FrameAfter(const SampleBank& bank, double from, double to, int32_t frames) {
  SamplePlayer held;
  held.Init(kRate);
  held.Strike(&bank);
  held.Tune(Hz(from));
  RunFrames(held, frames);
  held.Tune(Hz(to));
  if (!held.left_zone()) return -1.0;
  SamplePlayer moved;
  moved.Init(kRate);
  moved.Continue(held);
  return moved.Next() * kFullScale;
}

double FrameOfFresh(const SampleBank& bank, double midi, int32_t frames) {
  SamplePlayer fresh;
  fresh.Init(kRate);
  fresh.Strike(&bank);
  fresh.Tune(Hz(midi));
  RunFrames(fresh, frames);
  return fresh.Next() * kFullScale;
}

void CheckMoveInTime(
    const SampleBank& bank,
    double from,
    double to,
    int32_t frames
) {
  constexpr double kSlackFrames = 0.5;
  const double moved = FrameAfter(bank, from, to, frames);
  const double fresh = FrameOfFresh(bank, to, frames);
  char message[200];
  std::snprintf(
      message,
      sizeof message,
      "sample: a move %.0f->%.0f after %d frames resumes at recording frame "
      "%.1f (a player struck there reads %.1f)",
      from,
      to,
      frames,
      moved,
      fresh
  );
  Check(std::fabs(moved - fresh) <= kSlackFrames, message);
}

void CheckMovesInTime() {
  constexpr double kLow = 60.0;
  constexpr double kHigh = 72.0;
  SampleBank bank;
  bank.zones.push_back(Zone({kLow, 300, 900}, RecordingIndex));
  bank.zones.push_back(Zone({kHigh, 500, 1300}, RecordingIndex));
  CheckMoveInTime(bank, kLow, kHigh, 1500);
  CheckMoveInTime(bank, kHigh, kLow, 2000);
  // 700 frames is before either zone's first loop.
  CheckMoveInTime(bank, kLow, kHigh, 700);
}

// The new zone is recorded at half the rate, so it resumes at half as many of
// its own frames, not the same count.
void CheckMoveAcrossRates() {
  constexpr double kLow = 60.0;
  constexpr double kHigh = 72.0;
  SampleBank bank;
  bank.zones.push_back(Zone({kLow, 300, 900}, RecordingIndex));
  bank.zones.push_back(Zone({kHigh, 500, 1300, kRate / 2}, RecordingIndex));
  CheckMoveInTime(bank, kLow, kHigh, 1500);
}

constexpr uint32_t kSeamPeriod = 300;
constexpr double kSeamSpeed = 1.37;

SampleBank SpikedBeforeLoop(const Layout& layout) {
  constexpr double kAmplitude = 8000.0;
  constexpr int16_t kSpike = 30000;
  SampleBank bank;
  bank.zones.push_back(Zone(layout, [&](uint32_t i) {
    if (i == layout.loop_start - 1) return kSpike;
    return static_cast<int16_t>(std::lround(
        kAmplitude * std::sin(kTau * (i % kSeamPeriod) / kSeamPeriod)
    ));
  }));
  return bank;
}

double WorstStep(SamplePlayer& player, int32_t skip, int32_t frames) {
  double previous = RunFrames(player, skip);
  double worst = 0.0;
  for (int32_t i = 0; i < frames; ++i) {
    const double now = player.Next();
    worst = std::fmax(worst, std::fabs(now - previous) * kFullScale);
    previous = now;
  }
  return worst;
}

void CheckSeam() {
  constexpr double kAmplitude = 8000.0;
  constexpr int32_t kAfterFirstWrap = 1700;
  constexpr int32_t kFrames = 2600;
  constexpr double kStepSlack = 1.2;
  const Layout layout{69.0, 1000, 1000 + 4 * kSeamPeriod};
  const SampleBank bank = SpikedBeforeLoop(layout);
  SamplePlayer player;
  player.Init(kRate);
  player.Strike(&bank);
  player.Tune(Hz(layout.pitch_midi) * kSeamSpeed);
  const double worst = WorstStep(player, kAfterFirstWrap, kFrames);
  const double bound = kAmplitude * kTau * kSeamSpeed / kSeamPeriod;
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "sample: the loop seam never reads the frame before loop start "
      "(worst step %.0f, sine allows %.0f)",
      worst,
      bound
  );
  Check(worst <= kStepSlack * bound, message);
}

struct Rig {
  ToneSources sources;
  int32_t tones = 3;
  int32_t crossfading_frames = 0;
};

void Tune(Rig& rig, const std::vector<double>& midis) {
  for (size_t t = 0; t < midis.size(); ++t) {
    rig.sources.Tune(static_cast<int32_t>(t), Hz(midis[t]));
  }
}

void Play(Rig& rig, double seconds) {
  constexpr double kRampSeconds = 0.03;
  const double ramp_step = 1.0 / (kRampSeconds * kRate);
  rig.crossfading_frames = 0;
  for (size_t i = 0; i < Frames(seconds); ++i) {
    rig.sources.Step(ramp_step);
    for (int32_t t = 0; t < rig.tones; ++t) rig.sources.Sample(t);
    if (rig.sources.crossfading()) ++rig.crossfading_frames;
  }
}

void CheckCrossfadesSettle() {
  const SampleBank piano = SineBank({48.0, 72.0});
  const SampleBank guitar = SineBank({60.0});
  ToneSources::Banks banks{};
  banks[KB_TONE_TIMBRE_PIANO] = {&piano, 1};
  banks[KB_TONE_TIMBRE_GUITAR] = {&guitar, 1};
  Rig rig;
  rig.sources.Init(kRate);
  rig.sources.UseBanks(banks);
  rig.sources.SetTimbre(KB_TONE_TIMBRE_PIANO);
  Tune(rig, {48.0, 52.0, 55.0});
  rig.sources.Snap();
  Play(rig, 0.2);
  Tune(rig, {72.0, 76.0, 79.0});
  Play(rig, 0.2);
  rig.tones = 1;
  Play(rig, 0.2);
  rig.sources.SetTimbre(KB_TONE_TIMBRE_GUITAR);
  Play(rig, 0.2);
  Play(rig, 0.3);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "sample: crossfades settle after a jump, a voicing change and a timbre "
      "change (%d of the last frames still crossfading)",
      rig.crossfading_frames
  );
  Check(rig.crossfading_frames == 0, message);
}

void CheckStrikeStaysInZone() {
  const SampleBank bank = SineBank({48.0, 72.0});
  SamplePlayer player;
  player.Init(kRate);
  player.Strike(&bank);
  player.Tune(Hz(48.0));
  RunFrames(player, 1);
  player.Tune(Hz(72.0));
  const bool left = player.left_zone();
  player.Strike(&bank);
  Check(
      left && !player.left_zone(),
      "sample: a strike clears a zone the player had left"
  );
}

}  // namespace

void RunSourceTests() {
  CheckStrikeStaysInZone();
  CheckMovesInTime();
  CheckMoveAcrossRates();
  CheckSeam();
  CheckCrossfadesSettle();
}

}  // namespace tone_test
