#include <cmath>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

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
};

// Whole-sample periods make every loop seamless, so any pitch error measured
// is the player's.
const Recording kRecordings[] = {{57, 145}, {64, 98}};

void Put16(std::ofstream& out, uint16_t value) {
  out.put(static_cast<char>(value & 0xFFU));
  out.put(static_cast<char>(value >> 8U));
}

void Put32(std::ofstream& out, uint32_t value) {
  Put16(out, static_cast<uint16_t>(value & 0xFFFFU));
  Put16(out, static_cast<uint16_t>(value >> 16U));
}

void WriteWav(const std::string& path, uint32_t period, uint32_t frames) {
  std::ofstream out(path, std::ios::binary);
  out.write("RIFF", 4);
  Put32(out, 36 + frames * 2);
  out.write("WAVEfmt ", 8);
  Put32(out, 16);
  Put16(out, 1);
  Put16(out, 1);
  Put32(out, kFileRate);
  Put32(out, kFileRate * 2);
  Put16(out, 2);
  Put16(out, 16);
  out.write("data", 4);
  Put32(out, frames * 2);
  for (uint32_t n = 0; n < frames; ++n) {
    const uint32_t played = n < kSilentLead ? 0 : n - kSilentLead;
    const double value =
        kAmplitude * std::sin(kTau * (played % period) / period);
    Put16(
        out,
        static_cast<uint16_t>(static_cast<int16_t>(std::lround(value * 32767)))
    );
  }
}

double RecordedCents(const Recording& recording) {
  const double hz = static_cast<double>(kFileRate) / recording.period;
  return CentsBetween(hz, ExpectedHz(440.0, recording.root, 1.0, 0.0));
}

std::string WriteBank() {
  const std::string folder = std::string(KITBAG_TEST_SCRATCH) + "/sine-bank";
  std::filesystem::create_directories(folder);
  std::ofstream index(folder + "/instrument.txt");
  index << "kitbag-instrument 1\nrate " << kFileRate << "\n";
  const auto frames = static_cast<uint32_t>(kFileSeconds * kFileRate);
  for (const Recording& recording : kRecordings) {
    const uint32_t loop_end = kLoopStart + (frames - kLoopStart) /
                                               recording.period *
                                               recording.period;
    std::string name = "sine-";
    name += std::to_string(recording.root);
    name += ".wav";
    WriteWav(folder + "/" + name, recording.period, loop_end);
    char line[160];
    std::snprintf(
        line,
        sizeof line,
        "zone %d %.9f %u %u %s\n",
        recording.root,
        RecordedCents(recording),
        kLoopStart,
        loop_end,
        name.c_str()
    );
    index << line;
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
}

}  // namespace tone_test
