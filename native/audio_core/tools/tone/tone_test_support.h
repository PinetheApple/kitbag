#ifndef KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H
#define KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H

#include "kitbag_api.h"

#include <cstddef>
#include <cstdint>
#include <vector>

namespace tone_test {

constexpr double kRate = 48000.0;
constexpr uint32_t kBlockFrames = 480;
constexpr int32_t kDrone = KB_TONE_VOICE_DRONE;
constexpr int32_t kNote = KB_TONE_VOICE_NOTE;

kb_engine* NewEngine();
std::vector<float> RenderMono(kb_engine* engine, double seconds);
size_t Frames(double seconds);

double ExpectedHz(double a4_hz, int32_t midi, double ratio, double cents);
double MeasureHz(const std::vector<float>& mono, double expected_hz);
double CentsBetween(double hz, double reference_hz);
void CheckPitch(
    const std::vector<float>& mono,
    double want_hz,
    const char* what
);
double WorstPitchCents();

double MaxStep(const std::vector<float>& mono, size_t from, size_t to);
double Peak(const std::vector<float>& mono, size_t from, size_t to);

void RunPitchTests();
void RunClickTests();
void RunLifecycleTests();
void RunAllocationTests();

}  // namespace tone_test

#endif  // KITBAG_TOOLS_TONE_TONE_TEST_SUPPORT_H
