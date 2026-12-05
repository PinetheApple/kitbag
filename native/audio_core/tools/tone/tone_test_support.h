#ifndef KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H
#define KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H

#include "kitbag_api.h"

#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace tone_test {

constexpr double kRate = 48000.0;
constexpr uint32_t kBlockFrames = 480;
constexpr int32_t kDrone = KB_TONE_VOICE_DRONE;
constexpr int32_t kNote = KB_TONE_VOICE_NOTE;

constexpr double kSteadySeconds = 0.3;
constexpr double kChangeSeconds = 0.3;
constexpr double kStepMargin = 1.5;
constexpr double kTau = 6.283185307179586;
constexpr double kCentsPerOctave = 1200.0;
constexpr double kConcertA4Hz = 440.0;
constexpr int32_t kPianoFundamentalFromMidi = 72;
constexpr double kMeasureStarts[] =
    {0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0};

struct Steady {
  double step;
  float last;
};

kb_engine* NewEngine();
Steady SteadyState(kb_engine* engine);
double SteadyStep(kb_engine* engine);
std::vector<float> After(const Steady& before, kb_engine* engine);
void CheckStep(double step, double bound, const char* what);
std::vector<float> RenderMono(kb_engine* engine, double seconds);
size_t Frames(double seconds);

double ExpectedHz(double a4_hz, int32_t midi, double ratio, double cents);
double MeasureHz(const std::vector<float>& mono, double expected_hz);
double MedianOverStarts(
    const std::vector<float>& mono,
    const std::function<double(const std::vector<float>&)>& measure
);
double CentsBetween(double hz, double reference_hz);
void CheckPitch(
    const std::vector<float>& mono,
    double want_hz,
    const char* what
);
double WorstPitchCents();

double MagnitudeAt(
    const std::vector<float>& mono,
    size_t from,
    double seconds,
    double hz
);
double CycleHzAt(const std::vector<float>& mono, size_t from);

double MaxStep(const std::vector<float>& mono, size_t from, size_t to);
double Peak(const std::vector<float>& mono, size_t from, size_t to);

struct Zone {
  int32_t root;
  double cents;
  double loop_start;
  double loop_end;
};

double MeanPeriodHz(
    const std::vector<float>& mono,
    size_t from,
    size_t to,
    double expected_hz
);

bool Sampled(int32_t timbre);
std::string InstrumentFolder(int32_t timbre);
void LoadInstrument(kb_engine* engine, int32_t timbre);
void LoadInstruments(kb_engine* engine);
std::vector<Zone> Zones(int32_t timbre);

struct ZoneRender {
  std::vector<float> mono;
  size_t wrap;
  size_t loop;
};

// Empty mono when the engine cannot be created.
ZoneRender RenderZone(int32_t timbre, const Zone& zone, double past_wrap);

void RunPitchTests();
void RunClickTests();
void RunLifecycleTests();
void RunDetuneTests();
void RunArticulationTests();
void RunQueueTests();
void RunAllocationTests();
void RunEnvelopeShapeTests();
void RunInstrumentTests();
void RunPadTests();
void RunSamplePitchTests();
void RunZoneTests();
void RunPianoTests();
void RunSampleSoundTests();
void RunSampleExactTests();
void RunSampleRejectTests();
void RunSourceTests();
void RunTableTests();

}  // namespace tone_test

#endif  // KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H
