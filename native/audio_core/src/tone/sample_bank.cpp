#include "tone/sample_bank.h"

#include <cmath>
#include <fstream>
#include <utility>

#include "kitbag_tone_api.h"
#include "media/decoder.h"
#include "tuner/tuning_mode.h"
#include "tuner/tuning_rules.h"

namespace kitbag {

namespace {

constexpr const char* kIndexName = "/instrument.txt";
constexpr const char* kMagic = "kitbag-instrument";
constexpr int kVersion = 1;
constexpr size_t kMaxZones = 64;
constexpr double kMinRate = 8000.0;
constexpr double kMaxRate = 96000.0;
constexpr double kMaxZoneSeconds = 10.0;
constexpr double kMaxZoneCents = 100.0;
constexpr float kFullScale = 32767.0F;
constexpr int64_t kLongestLoopEnd = int64_t{1} << 31U;
constexpr double kHighestReachableMidi =
    TuningMode::kMaxMidi + (KB_TONE_MAX_CENTS + KB_TONE_MAX_DETUNE_CENTS) /
                               tuning_rules::kCentsPerSemitone;

struct ZoneLine {
  int root = -1;
  double cents = 0.0;
  int64_t loop_start = -1;
  int64_t loop_end = -1;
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

bool LoopFits(const ZoneLine& line, size_t pcm_frames) {
  return line.loop_end <= static_cast<int64_t>(pcm_frames);
}

bool BuildZone(
    const std::string& directory,
    const ZoneLine& line,
    double rate,
    SampleZone* zone
) {
  std::vector<float> pcm;
  if (!Decode(directory + "/" + line.file, rate, &pcm)) return false;
  if (!LoopFits(line, pcm.size())) return false;
  const auto loop_start = static_cast<uint32_t>(line.loop_start);
  const auto loop_end = static_cast<uint32_t>(line.loop_end);
  zone->frames.reserve(size_t{kLeadFrames} + loop_end + kWrapFrames);
  zone->frames.assign(kLeadFrames, 0);
  for (uint32_t i = 0; i < loop_end; ++i) {
    zone->frames.push_back(ToPcm(pcm[i]));
  }
  for (uint32_t i = 0; i < kWrapFrames; ++i) {
    zone->frames.push_back(ToPcm(pcm[loop_start + i]));
  }
  zone->pitch_midi = line.root + line.cents / tuning_rules::kCentsPerSemitone;
  zone->rate = rate;
  zone->loop_start = loop_start;
  zone->loop_end = loop_end;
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

bool ValidLine(const ZoneLine& line) {
  return line.root >= 0 && line.root <= TuningMode::kMaxMidi &&
         std::fabs(line.cents) <= kMaxZoneCents && line.loop_start >= 0 &&
         line.loop_end <= kLongestLoopEnd &&
         line.loop_end - line.loop_start >= kMinLoopFrames &&
         !line.file.empty() && line.file.find('/') == std::string::npos;
}

bool ReadZones(std::istream& index, std::vector<ZoneLine>* lines) {
  std::string key;
  while (index >> key) {
    ZoneLine line;
    index >> line.root >> line.cents >> line.loop_start >> line.loop_end >>
        line.file;
    if (!index || key != "zone" || lines->size() == kMaxZones) return false;
    if (!ValidLine(line)) return false;
    lines->push_back(std::move(line));
  }
  return !lines->empty();
}

bool WithinBytes(const std::vector<ZoneLine>& lines) {
  size_t bytes = 0;
  for (const ZoneLine& line : lines) {
    bytes += (static_cast<size_t>(line.loop_end) + kLeadFrames + kWrapFrames) *
             sizeof(int16_t);
  }
  return bytes <= kMaxBankBytes;
}

bool ReachableRates(const SampleBank& bank, double engine_rate) {
  const SampleZone* highest = &bank.zones[0];
  for (const SampleZone& zone : bank.zones) {
    if (zone.pitch_midi > highest->pitch_midi) highest = &zone;
  }
  const double ratio =
      tuning_rules::HzForMidi(kHighestReachableMidi, TuningMode::kMaxA4Hz) /
      tuning_rules::HzForMidi(highest->pitch_midi, TuningMode::kDefaultA4Hz);
  return ratio * highest->rate / engine_rate <= kMaxReadRate;
}

}  // namespace

bool LoadSampleBank(
    const std::string& directory,
    double engine_rate,
    SampleBank* bank
) {
  std::ifstream index(directory + kIndexName);
  double rate = 0.0;
  std::vector<ZoneLine> lines;
  if (!index || !ReadHeader(index, &rate) || !ReadZones(index, &lines) ||
      !WithinBytes(lines)) {
    return false;
  }
  SampleBank loaded;
  loaded.zones.resize(lines.size());
  for (size_t i = 0; i < lines.size(); ++i) {
    if (!BuildZone(directory, lines[i], rate, &loaded.zones[i])) return false;
  }
  if (!ReachableRates(loaded, engine_rate)) return false;
  *bank = std::move(loaded);
  return true;
}

}  // namespace kitbag
