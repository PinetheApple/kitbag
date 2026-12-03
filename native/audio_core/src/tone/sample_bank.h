#ifndef KITBAG_TONE_SAMPLE_BANK_H
#define KITBAG_TONE_SAMPLE_BANK_H

#include <cstdint>
#include <string>
#include <vector>

namespace kitbag {

// frames holds one silent lead sample, the recording up to loop_end, then the
// first two loop samples again, so 4-point interpolation never reads past it.
struct SampleZone {
  std::vector<int16_t> frames;
  double pitch_midi = 0.0;
  double rate = 0.0;
  uint32_t loop_start = 0;
  uint32_t loop_end = 0;
};

constexpr uint32_t kMinLoopFrames = 256;

struct SampleBank {
  std::vector<SampleZone> zones;
};

bool LoadSampleBank(const std::string& directory, SampleBank* bank);

}  // namespace kitbag

#endif  // KITBAG_TONE_SAMPLE_BANK_H
