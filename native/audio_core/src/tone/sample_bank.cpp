#include "tone/sample_bank.h"

#include <cmath>
#include <fstream>
#include <sstream>
#include <utility>

#include "media/decoder.h"

namespace kitbag {

namespace {

constexpr const char* kIndexName = "/instrument.txt";
constexpr const char* kMagic = "kitbag-instrument";
constexpr int kVersion = 1;
constexpr size_t kMaxZones = 64;
constexpr double kMinRate = 8000.0;
constexpr double kMaxRate = 96000.0;
constexpr double kMaxZoneSeconds = 10.0;
constexpr double kCentsPerSemitone = 100.0;
constexpr float kFullScale = 32767.0F;
constexpr uint32_t kLeadFrames = 1;
constexpr uint32_t kWrapFrames = 2;

struct ZoneLine {
  int root = 0;
  double cents = 0.0;
  uint32_t loop_start = 0;
  uint32_t loop_end = 0;
  std::string file;
};

int16_t ToPcm(float sample) {
  const float clamped = std::fmax(-1.0F, std::fmin(1.0F, sample));
  return static_cast<int16_t>(std::lround(clamped * kFullScale));
}

bool Decode(const std::string& path, double rate, std::vector<float>* out) {
  Decoder decoder;
  if (!decoder.Open(path.c_str())) return false;
  const DecoderInfo info = decoder.info();
  if (info.channels != 1 || info.sample_rate != rate) return false;
  if (info.total_frames > static_cast<uint64_t>(rate * kMaxZoneSeconds)) {
    return false;
  }
  uint64_t frames = 0;
  *out = decoder.DecodeAll(&frames);
  return frames == info.total_frames;
}

bool BuildZone(
    const std::string& directory,
    const ZoneLine& line,
    double rate,
    SampleZone* zone
) {
  std::vector<float> pcm;
  if (!Decode(directory + "/" + line.file, rate, &pcm)) return false;
  if (line.loop_end > pcm.size() ||
      line.loop_start + kMinLoopFrames > line.loop_end) {
    return false;
  }
  zone->frames.assign(kLeadFrames, 0);
  for (uint32_t i = 0; i < line.loop_end; ++i) {
    zone->frames.push_back(ToPcm(pcm[i]));
  }
  for (uint32_t i = 0; i < kWrapFrames; ++i) {
    zone->frames.push_back(ToPcm(pcm[line.loop_start + i]));
  }
  zone->pitch_midi = line.root + line.cents / kCentsPerSemitone;
  zone->rate = rate;
  zone->loop_start = line.loop_start;
  zone->loop_end = line.loop_end;
  return true;
}

bool ReadHeader(std::istream& index, double* rate) {
  std::string magic;
  std::string key;
  int version = 0;
  index >> magic >> version >> key >> *rate;
  return index && magic == kMagic && version == kVersion && key == "rate" &&
         *rate >= kMinRate && *rate <= kMaxRate;
}

bool ReadZones(std::istream& index, std::vector<ZoneLine>* lines) {
  std::string key;
  while (index >> key) {
    ZoneLine line;
    index >> line.root >> line.cents >> line.loop_start >> line.loop_end >>
        line.file;
    if (!index || key != "zone" || lines->size() == kMaxZones) return false;
    if (line.file.find('/') != std::string::npos) return false;
    lines->push_back(std::move(line));
  }
  return !lines->empty();
}

}  // namespace

bool LoadSampleBank(const std::string& directory, SampleBank* bank) {
  std::ifstream index(directory + kIndexName);
  double rate = 0.0;
  std::vector<ZoneLine> lines;
  if (!index || !ReadHeader(index, &rate) || !ReadZones(index, &lines)) {
    return false;
  }
  SampleBank loaded;
  loaded.zones.resize(lines.size());
  for (size_t i = 0; i < lines.size(); ++i) {
    if (!BuildZone(directory, lines[i], rate, &loaded.zones[i])) return false;
  }
  *bank = std::move(loaded);
  return true;
}

}  // namespace kitbag
