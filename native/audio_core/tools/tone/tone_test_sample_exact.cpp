#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"
#include "tone_wav.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr uint32_t kFileRate = 32000;
constexpr double kFileSeconds = 1.0;
constexpr uint32_t kLoopStart = kFileRate / 2;
constexpr double kAmplitude = 0.5;
constexpr uint32_t kSilentLead = kFileRate / 50;
constexpr double kTau = 6.283185307179586;

struct Recording {
  int32_t root;
  uint32_t period;
  double third;
};

// Whole-sample periods make every loop seamless, so any pitch error measured
// is the player's.
// The E4 zone carries a third harmonic, so a held voice that moves onto it can
// be heard to have changed zone.
const Recording kRecordings[] = {{57, 145, 0.0}, {64, 98, 0.3}};

std::vector<int16_t> Sine(const Recording& recording, uint32_t frames) {
  const uint32_t period = recording.period;
  constexpr double kFullScale = 32767.0;
  std::vector<int16_t> samples(frames);
  for (uint32_t n = 0; n < frames; ++n) {
    const uint32_t played = n < kSilentLead ? 0 : n - kSilentLead;
    const double theta = kTau * (played % period) / period;
    const double value =
        kAmplitude * (std::sin(theta) + recording.third * std::sin(3 * theta)) /
        (1.0 + recording.third);
    samples[n] = static_cast<int16_t>(std::lround(value * kFullScale));
  }
  return samples;
}

double RecordedCents(const Recording& recording) {
  const double hz = static_cast<double>(kFileRate) / recording.period;
  return CentsBetween(hz, ExpectedHz(440.0, recording.root, 1.0, 0.0));
}

std::string ZoneLine(const Recording& recording, uint32_t loop_end) {
  char line[160];
  std::snprintf(
      line,
      sizeof line,
      "zone %d %.9f %u %u sine-%d.wav\n",
      recording.root,
      RecordedCents(recording),
      kLoopStart,
      loop_end,
      recording.root
  );
  return line;
}

std::string WriteBank() {
  const std::string folder = std::string(KITBAG_TEST_SCRATCH) + "/sine-bank";
  std::filesystem::create_directories(folder);
  std::ofstream index(folder + "/instrument.txt");
  index << "kitbag-instrument 1\nrate " << kFileRate << "\n";
  const auto frames = static_cast<uint32_t>(kFileSeconds * kFileRate);
  for (const Recording& recording : kRecordings) {
    const uint32_t whole = (frames - kLoopStart) / recording.period;
    const uint32_t loop_end = kLoopStart + whole * recording.period;
    const std::string name = "/sine-" + std::to_string(recording.root);
    const std::vector<int16_t> samples = Sine(recording, loop_end);
    WriteWav(folder + name + ".wav", kFileRate, 1, samples);
    index << ZoneLine(recording, loop_end);
  }
  return folder;
}

struct Case {
  int32_t midi;
  double fine;
  double detune;
  double a4;
  const char* what;
};

double ResidualDb(const std::vector<float>& mono, double hz) {
  double cc = 0.0;
  double ss = 0.0;
  double cs = 0.0;
  double xc = 0.0;
  double xs = 0.0;
  for (size_t n = 0; n < mono.size(); ++n) {
    const double c = std::cos(kTau * hz * n / kRate);
    const double s = std::sin(kTau * hz * n / kRate);
    cc += c * c;
    ss += s * s;
    cs += c * s;
    xc += mono[n] * c;
    xs += mono[n] * s;
  }
  const double det = cc * ss - cs * cs;
  const double a = (xc * ss - xs * cs) / det;
  const double b = (xs * cc - xc * cs) / det;
  double residual = 0.0;
  double total = 0.0;
  for (size_t n = 0; n < mono.size(); ++n) {
    const double fit = a * std::cos(kTau * hz * n / kRate) +
                       b * std::sin(kTau * hz * n / kRate);
    residual += (mono[n] - fit) * (mono[n] - fit);
    total += double{mono[n]} * mono[n];
  }
  return 10.0 * std::log10(residual / total);
}

void CheckClean(const std::string& folder) {
  constexpr double kMaxResidualDb = -85.0;
  constexpr int32_t kB3 = 59;
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_load_instrument(engine, KB_TONE_TIMBRE_PIANO, folder.c_str());
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_PIANO);
  kb_tone_set_note(engine, kNote, kB3);
  kb_tone_start(engine, kNote);
  RenderMono(engine, 0.5);
  const std::vector<float> mono = RenderMono(engine, 0.5);
  kb_engine_destroy(engine);
  const double db = ResidualDb(mono, ExpectedHz(440.0, kB3, 1.0, 0.0));
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "sample: a resampled sine recording stays a sine (residual %.1f dB)",
      db
  );
  Check(db <= kMaxResidualDb, message);
}

void CheckCase(const std::string& folder, const Case& c) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_load_instrument(engine, KB_TONE_TIMBRE_PIANO, folder.c_str());
  kb_tuner_set_a4(engine, c.a4);
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_PIANO);
  kb_tone_set_note(engine, kNote, c.midi);
  kb_tone_set_fine_cents(engine, kNote, c.fine);
  kb_tone_set_detune_cents(engine, kNote, c.detune);
  kb_tone_start(engine, kNote);
  RenderMono(engine, 0.5);
  const std::vector<float> mono = RenderMono(engine, 1.6);
  kb_engine_destroy(engine);
  CheckPitch(mono, ExpectedHz(c.a4, c.midi, 1.0, c.fine + c.detune), c.what);
}

}  // namespace

// The recording opens with kSilentLead of silence, so a player that starts
// anywhere but its first frame sounds early.
void CheckOnset(const std::string& folder) {
  constexpr double kHeard = 0.05;
  constexpr double kSlackSeconds = 0.0001;
  const Recording& recording = kRecordings[0];
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_load_instrument(engine, KB_TONE_TIMBRE_PIANO, folder.c_str());
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_PIANO);
  kb_tone_set_note(engine, kNote, recording.root);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = RenderMono(engine, 0.1);
  kb_engine_destroy(engine);
  const double speed =
      std::exp2(-RecordedCents(recording) / 1200.0) * kFileRate / kRate;
  const double want = kSilentLead / speed / kRate;
  size_t heard = 0;
  while (heard < mono.size() && std::fabs(mono[heard]) < kHeard * kAmplitude) {
    ++heard;
  }
  const double at = static_cast<double>(heard) / kRate;
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "sample: a recording plays from its first frame (onset at %.5f s, "
      "want %.5f s)",
      at,
      want
  );
  Check(std::fabs(at - want) <= kSlackSeconds, message);
}

std::vector<float>
HeldMove(const std::string& folder, double prime_seconds, Steady* before) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {};
  kb_tone_load_instrument(engine, KB_TONE_TIMBRE_PIANO, folder.c_str());
  kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRE_PIANO);
  kb_tone_set_note(engine, kDrone, kRecordings[0].root);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, prime_seconds);
  *before = SteadyState(engine);
  kb_tone_set_note(engine, kDrone, kRecordings[1].root);
  std::vector<float> mono = After(*before, engine);
  const std::vector<float> later = RenderMono(engine, 1.6);
  mono.insert(mono.end(), later.begin(), later.end());
  kb_engine_destroy(engine);
  return mono;
}

double ZoneChangeOverBound(const std::string& folder, double prime_seconds) {
  Steady before{};
  const std::vector<float> mono = HeldMove(folder, prime_seconds, &before);
  const size_t settled = Frames(kChangeSeconds);
  const double after = MaxStep(mono, settled, mono.size());
  return MaxStep(mono, 0, settled) /
         (kStepMargin * std::max(before.step, after));
}

void CheckHeldMove(const std::string& folder) {
  constexpr double kPrimes[] = {0.0, 0.0013, 0.0029, 0.0041};
  Steady before{};
  const std::vector<float> mono = HeldMove(folder, 0.0, &before);
  const size_t settled = Frames(kChangeSeconds);
  const std::vector<float> after(mono.begin() + settled, mono.end());
  const double hz = ExpectedHz(440.0, kRecordings[1].root, 1.0, 0.0);
  CheckPitch(after, hz, "sine recording held from A3 to E4");
  const double third =
      MagnitudeAt(after, 0, 1.0, 3.0 * hz) / MagnitudeAt(after, 0, 1.0, hz);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "sample: a held voice moved to E4 plays the E4 zone "
      "(third harmonic at %.3f)",
      third
  );
  Check(third > kRecordings[1].third / 2.0, message);
  double worst = 0.0;
  for (const double prime : kPrimes) {
    worst = std::max(worst, ZoneChangeOverBound(folder, prime));
  }
  std::snprintf(
      message,
      sizeof message,
      "click: the zone change crossfades (worst %.2f of the bound)",
      worst
  );
  Check(worst <= 1.0, message);
}

void RunSampleExactTests() {
  const std::string folder = WriteBank();
  const Case cases[] = {
      {59, 0.0, 0.0, 440.0, "sine recording B3, two semitones over its root"},
      {62, 0.0, 0.0, 440.0, "sine recording D4, two semitones under its root"},
      {59, 13.7, -31.3, 440.0, "sine recording B3 fine +13.7, detune -31.3"},
      {62, 0.0, 47.9, 440.0, "sine recording D4 detune +47.9"},
      {59, 0.0, -88.1, 442.0, "sine recording B3 at A4 442, detune -88.1"},
  };
  for (const Case& c : cases) CheckCase(folder, c);
  CheckClean(folder);
  CheckOnset(folder);
  CheckHeldMove(folder);
}

}  // namespace tone_test
