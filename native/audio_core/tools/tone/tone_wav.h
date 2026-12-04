#ifndef KITBAG_TOOLS_TONE_TONE_WAV_H
#define KITBAG_TOOLS_TONE_TONE_WAV_H

#include <cstdint>
#include <fstream>
#include <string>
#include <vector>

namespace tone_test {

inline void Put16(std::ofstream& out, uint16_t value) {
  out.put(static_cast<char>(value & 0xFFU));
  out.put(static_cast<char>(value >> 8U));
}

inline void Put32(std::ofstream& out, uint32_t value) {
  Put16(out, static_cast<uint16_t>(value & 0xFFFFU));
  Put16(out, static_cast<uint16_t>(value >> 16U));
}

inline void WriteWav(
    const std::string& path,
    uint32_t rate,
    uint16_t channels,
    const std::vector<int16_t>& samples
) {
  constexpr uint32_t kBytes = 2;
  const auto data = static_cast<uint32_t>(samples.size() * kBytes);
  std::ofstream out(path, std::ios::binary);
  out.write("RIFF", 4);
  Put32(out, 36 + data);
  out.write("WAVEfmt ", 8);
  Put32(out, 16);
  Put16(out, 1);
  Put16(out, channels);
  Put32(out, rate);
  Put32(out, rate * channels * kBytes);
  Put16(out, static_cast<uint16_t>(channels * kBytes));
  Put16(out, 16);
  out.write("data", 4);
  Put32(out, data);
  for (const int16_t sample : samples) {
    Put16(out, static_cast<uint16_t>(sample));
  }
}

}  // namespace tone_test

#endif  // KITBAG_TOOLS_TONE_TONE_WAV_H
