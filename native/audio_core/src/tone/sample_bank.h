#ifndef KITBAG_TONE_SAMPLE_BANK_H
#define KITBAG_TONE_SAMPLE_BANK_H

#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

namespace kitbag {

// A zone's frames: kLeadFrames of silence, the recording up to loop_end, then
// its first kWrapFrames loop frames again, so 4-point reads stay in bounds.
constexpr uint32_t kLeadFrames = 1;
constexpr uint32_t kWrapFrames = 3;
constexpr uint32_t kMinLoopFrames = 256;
// One subtraction must bring a read past the loop end back inside the loop.
constexpr double kMaxReadRate = kMinLoopFrames / 4.0;
constexpr size_t kMaxBankBytes = size_t{32} << 20U;

struct SampleZone {
  std::vector<int16_t> frames;
  double pitch_midi = 0.0;
  double rate = 0.0;
  uint32_t loop_start = 0;
  uint32_t loop_end = 0;
};

struct SampleBank {
  std::vector<SampleZone> zones;
};

// App thread. False for an index or recording that does not hold up, or a
// bank whose highest reachable note would need a read rate above kMaxReadRate.
bool LoadSampleBank(
    const std::string& directory,
    double engine_rate,
    SampleBank* bank
);

}  // namespace kitbag

#endif  // KITBAG_TONE_SAMPLE_BANK_H
