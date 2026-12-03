#include <cstdint>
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

constexpr uint32_t kRate = 8000;
constexpr uint32_t kSecond = kRate;

struct Wav {
  std::string name;
  uint32_t rate;
  uint16_t channels;
  uint32_t frames;
};

struct Case {
  const char* what;
  std::string index;
  std::vector<Wav> wavs;
};

const Wav kGood{"ok.wav", kRate, 1, kSecond};

std::string Header(uint32_t rate = kRate) {
  return "kitbag-instrument 1\nrate " + std::to_string(rate) + "\n";
}

std::string Zones(const std::string& line, int count) {
  std::string zones;
  for (int i = 0; i < count; ++i) zones += line;
  return zones;
}

const char* const kZone = "zone 60 0 0 4000 ok.wav\n";

std::vector<Case> IndexCases() {
  const std::string zone = kZone;
  return {
      {"bad magic", "kitbag-instrumnt 1\nrate 8000\n" + zone, {kGood}},
      {"rate below range", Header(7000) + zone, {{"ok.wav", 7000, 1, 7000}}},
      {"a slash in the file name",
       Header() + "zone 60 0 0 4000 a/ok.wav\n",
       {kGood}},
      {"65 zones", Header() + Zones(zone, 65), {kGood}},
      {"a stereo file", Header() + zone, {{"ok.wav", kRate, 2, kSecond}}},
      {"a rate mismatch", Header() + zone, {{"ok.wav", 16000, 1, 16000}}},
      {"over 10 s", Header() + zone, {{"ok.wav", kRate, 1, 10 * kSecond + 1}}},
  };
}

std::vector<Case> ZoneCases() {
  return {
      {"a loop past the file", Header() + "zone 60 0 0 9000 ok.wav\n", {kGood}},
      {"a loop under 256 frames",
       Header() + "zone 60 0 0 100 ok.wav\n",
       {kGood}},
      {"a wrapping loop start",
       Header() + "zone 60 0 4294967200 200 ok.wav\n",
       {kGood}},
      {"a negative loop start",
       Header() + "zone 60 0 -5 4000 ok.wav\n",
       {kGood}},
      {"root 128", Header() + "zone 128 0 0 4000 ok.wav\n", {kGood}},
      {"cents 150", Header() + "zone 60 150 0 4000 ok.wav\n", {kGood}},
      {"a missing file", Header() + "zone 60 0 0 4000 gone.wav\n", {}},
      {"a read rate past the cap",
       Header() + "zone 0 0 0 4000 ok.wav\n",
       {kGood}},
      {"over the byte cap",
       Header(48000) + Zones("zone 60 0 0 456000 big.wav\n", 40),
       {{"big.wav", 48000, 1, 456000}}},
  };
}

std::string Write(const std::string& folder, const Case& c) {
  std::filesystem::remove_all(folder);
  std::filesystem::create_directories(folder);
  std::ofstream(folder + "/instrument.txt") << c.index;
  for (const Wav& wav : c.wavs) {
    const std::vector<int16_t> silence(
        static_cast<size_t>(wav.frames) * wav.channels
    );
    WriteWav(folder + "/" + wav.name, wav.rate, wav.channels, silence);
  }
  return folder;
}

bool Loads(const std::string& folder) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return false;
  const bool ok =
      kb_tone_load_instrument(engine, KB_TONE_TIMBRE_GUITAR, folder.c_str()) ==
          KB_OK &&
      kb_tone_instrument_loaded(engine, KB_TONE_TIMBRE_GUITAR) == 1;
  kb_engine_destroy(engine);
  return ok;
}

}  // namespace

void RunSampleRejectTests() {
  const std::string folder = std::string(KITBAG_TEST_SCRATCH) + "/reject";
  Check(
      Loads(Write(
          folder,
          {"control", Header() + "zone 60 0 0 4000 ok.wav\n", {kGood}}
      )),
      "reject: the control bank loads"
  );
  for (const auto& cases : {IndexCases(), ZoneCases()}) {
    for (const Case& c : cases) {
      const std::string message = std::string("reject: ") + c.what;
      Check(!Loads(Write(folder, c)), message.c_str());
    }
  }
}

}  // namespace tone_test
