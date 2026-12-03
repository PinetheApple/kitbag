#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <iterator>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA3 = 57;
constexpr double kAfterAttackSeconds = 0.6;
constexpr double kOnsetSeconds = 0.02;
constexpr double kNearPeakSeconds = 0.15;
constexpr double kPrimeMs[] = {37.0, 61.0, 89.0};

struct Instrument {
  int32_t timbre;
  const char* name;
};

const Instrument kInstruments[] = {
    {KB_TONE_TIMBRE_PIANO, "Piano"},
    {KB_TONE_TIMBRE_PAD, "Pad"},
    {KB_TONE_TIMBRE_GUITAR, "Guitar"},
    {KB_TONE_TIMBRE_STRINGS, "Strings"},
};

void Report(bool ok, const char* format, const char* name, double value) {
  char message[160];
  std::snprintf(message, sizeof message, format, name, value);
  Check(ok, message);
}

kb_engine* Voice(int32_t voice, int32_t timbre) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return nullptr;
  kb_tone_set_timbre(engine, voice, timbre);
  kb_tone_set_note(engine, voice, kA3);
  return engine;
}

// A primer note leaves the oscillator mid-cycle, so a hard start would step.
double OnsetOverBound(int32_t timbre, double prime_ms) {
  kb_engine* engine = Voice(kNote, timbre);
  if (engine == nullptr) return 1e9;
  kb_tone_play(engine, kNote, prime_ms);
  RenderMono(engine, 1.5);
  const Steady silence = SteadyState(engine);
  kb_tone_start(engine, kNote);
  std::vector<float> mono = RenderMono(engine, kNearPeakSeconds);
  mono.insert(mono.begin(), silence.last);
  kb_engine_destroy(engine);
  const size_t onset = Frames(kOnsetSeconds);
  const double bound = kStepMargin * MaxStep(mono, onset, mono.size());
  return MaxStep(mono, 0, onset) / bound;
}

double StopOverBound(int32_t timbre, double prime_ms) {
  kb_engine* engine = Voice(kDrone, timbre);
  if (engine == nullptr) return 1e9;
  kb_tone_start(engine, kDrone);
  RenderMono(engine, kAfterAttackSeconds + prime_ms / 1000.0);
  const Steady steady = SteadyState(engine);
  kb_tone_stop(engine, kDrone);
  const std::vector<float> mono = After(steady, engine);
  kb_engine_destroy(engine);
  return MaxStep(mono, 0, mono.size()) / (kStepMargin * steady.step);
}

void TestClicks() {
  for (const Instrument& instrument : kInstruments) {
    double onset = 0.0;
    double stop = 0.0;
    for (const double prime_ms : kPrimeMs) {
      onset = std::max(onset, OnsetOverBound(instrument.timbre, prime_ms));
      stop = std::max(stop, StopOverBound(instrument.timbre, prime_ms));
    }
    Report(
        onset <= 1.0,
        "click: %s start steps within the bound (worst %.2f of it)",
        instrument.name,
        onset
    );
    Report(
        stop <= 1.0,
        "click: %s stop steps within the bound (worst %.2f of it)",
        instrument.name,
        stop
    );
  }
}

double DroneHeld(int32_t timbre) {
  constexpr double kLaterSeconds = 3.0;
  kb_engine* engine = Voice(kDrone, timbre);
  if (engine == nullptr) return 0.0;
  kb_tone_start(engine, kDrone);
  const std::vector<float> early = RenderMono(engine, kAfterAttackSeconds);
  RenderMono(engine, kLaterSeconds);
  const std::vector<float> late = RenderMono(engine, 0.1);
  kb_engine_destroy(engine);
  const size_t from = early.size() - Frames(0.1);
  return Peak(late, 0, late.size()) / Peak(early, from, early.size());
}

void TestDroneSustains() {
  constexpr double kSlack = 0.01;
  for (const Instrument& instrument : kInstruments) {
    if (instrument.timbre != KB_TONE_TIMBRE_PIANO &&
        instrument.timbre != KB_TONE_TIMBRE_GUITAR) {
      continue;
    }
    const double held = DroneHeld(instrument.timbre);
    Report(
        std::fabs(held - 1.0) <= kSlack,
        "drone: %s holds full level while held (%.3f after 3 s)",
        instrument.name,
        held
    );
  }
}

double SwitchOverBound(double prime_ms) {
  kb_engine* engine = Voice(kNote, KB_TONE_TIMBRE_PIANO);
  if (engine == nullptr) return 1e9;
  kb_tone_start(engine, kNote);
  RenderMono(engine, 0.8 + prime_ms / 1000.0);
  const Steady before = SteadyState(engine);
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_PAD);
  const std::vector<float> mono = After(before, engine);
  const double bound = kStepMargin * std::max(before.step, SteadyStep(engine));
  kb_engine_destroy(engine);
  return MaxStep(mono, 0, mono.size()) / bound;
}

void TestSwitchMidDecay() {
  double worst = 0.0;
  for (const double prime_ms : kPrimeMs) {
    worst = std::max(worst, SwitchOverBound(prime_ms));
  }
  Report(
      worst <= 1.0,
      "click: %s mid-decay switch to Pad steps within the bound (%.2f)",
      "Piano",
      worst
  );
}

void TestTimbreSetting() {
  const char* const names[] = KB_TONE_TIMBRE_NAMES;
  const char* const appended[] = {"Piano", "Pad", "Guitar", "Strings"};
  bool named = std::size(names) == KB_TONE_TIMBRES &&
               KB_TONE_TIMBRE_STRINGS == KB_TONE_TIMBRES - 1;
  for (int32_t i = 0; i < 4 && named; ++i) {
    named = std::strcmp(names[KB_TONE_TIMBRE_PIANO + i], appended[i]) == 0;
  }
  Check(named, "setting: the four instruments are appended with their names");
  kb_engine* engine = NewEngine();
  bool round_trip = engine != nullptr;
  for (int32_t voice = 0; voice < KB_TONE_VOICES && round_trip; ++voice) {
    for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
      round_trip = round_trip &&
                   kb_tone_set_timbre(engine, voice, timbre) == KB_OK &&
                   kb_tone_get_timbre(engine, voice) == timbre;
    }
  }
  Check(round_trip, "setting: every timbre sets and reads back on both voices");
  kb_engine_destroy(engine);
}

}  // namespace

void RunInstrumentTests() {
  TestTimbreSetting();
  TestClicks();
  TestDroneSustains();
  TestSwitchMidDecay();
}

}  // namespace tone_test
