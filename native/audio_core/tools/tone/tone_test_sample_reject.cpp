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

struct Banks {
  std::string silent;
  std::string tone;
  std::string bad;
};

kb_tone_bank* Decode(kb_engine* engine, const std::string& folder) {
  static int stale = 0;
  auto* bank = reinterpret_cast<kb_tone_bank*>(&stale);
  kb_tone_decode_instrument(engine, folder.c_str(), &bank);
  return bank;
}

void CheckDecode(
    kb_engine* engine,
    const std::string& good,
    const std::string& bad
) {
  kb_tone_bank* bank = Decode(engine, good);
  Check(
      bank != nullptr &&
          kb_tone_instrument_loaded(engine, KB_TONE_TIMBRE_GUITAR) == 0,
      "two-step: a decode publishes nothing"
  );
  kb_tone_free_instrument(bank);
  Check(
      Decode(engine, bad) == nullptr,
      "two-step: a bad decode hands back NULL"
  );
  kb_tone_free_instrument(nullptr);
}

std::string WriteToneBank(const std::string& folder) {
  constexpr double kAmplitude = 16000.0;
  constexpr double kHz = 261.63;
  constexpr double kTau = 6.283185307179586;
  std::filesystem::remove_all(folder);
  std::filesystem::create_directories(folder);
  std::ofstream(folder + "/instrument.txt") << Header() << kZone;
  std::vector<int16_t> tone(kSecond);
  for (uint32_t n = 0; n < kSecond; ++n) {
    tone[n] =
        static_cast<int16_t>(kAmplitude * std::sin(kTau * kHz * n / kRate));
  }
  WriteWav(folder + "/ok.wav", kRate, 1, tone);
  return folder;
}

double HeldPeak(kb_engine* engine) {
  constexpr double kSettleSeconds = 0.2;
  constexpr double kWindowSeconds = 0.1;
  RenderMono(engine, kSettleSeconds);
  const std::vector<float> mono = RenderMono(engine, kWindowSeconds);
  return Peak(mono, 0, mono.size());
}

void CheckRefused(kb_engine* engine, const std::string& good) {
  const kb_result sine = kb_tone_publish_instrument(
      engine,
      KB_TONE_TIMBRE_SINE,
      Decode(engine, good)
  );
  Check(
      sine == KB_ERROR_INVALID_ARGUMENT &&
          kb_tone_publish_instrument(engine, KB_TONE_TIMBRE_GUITAR, nullptr) ==
              KB_ERROR_INVALID_ARGUMENT,
      "two-step: an unsampled timbre or a NULL bank is refused"
  );
}

// The banks differ audibly: a held note keeps sounding only while the first
// (a tone) stays published over the second (silence).
void CheckPublishOnce(kb_engine* engine, const Banks& banks) {
  constexpr int32_t kGuitar = KB_TONE_TIMBRE_GUITAR;
  constexpr int32_t kC4 = 60;
  constexpr double kHeard = 0.05;
  const kb_result first =
      kb_tone_publish_instrument(engine, kGuitar, Decode(engine, banks.tone));
  Check(
      first == KB_OK && kb_tone_instrument_loaded(engine, kGuitar) == 1,
      "two-step: publishing the decode loads the timbre"
  );
  kb_tone_set_timbre(engine, kNote, kGuitar);
  kb_tone_set_note(engine, kNote, kC4);
  kb_tone_start(engine, kNote);
  const double before = HeldPeak(engine);
  const kb_result second =
      kb_tone_publish_instrument(engine, kGuitar, Decode(engine, banks.silent));
  const kb_result load =
      kb_tone_load_instrument(engine, kGuitar, banks.bad.c_str());
  const double after = HeldPeak(engine);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "two-step: a loaded timbre keeps its first bank (peak %.3f, then %.3f)",
      before,
      after
  );
  Check(second == KB_OK && load == KB_OK && after > kHeard, message);
}

void CheckTwoStep(const Banks& banks) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  CheckDecode(engine, banks.silent, banks.bad);
  CheckRefused(engine, banks.silent);
  CheckPublishOnce(engine, banks);
  kb_engine_destroy(engine);
}

}  // namespace

void RunSampleRejectTests() {
  const std::string folder = std::string(KITBAG_TEST_SCRATCH) + "/reject";
  const Case control{"control", Header() + kZone, {kGood}};
  Check(Loads(Write(folder, control)), "reject: the control bank loads");
  CheckTwoStep({folder, WriteToneBank(folder + "-tone"), folder + "-missing"});
  for (const auto& cases : {IndexCases(), ZoneCases()}) {
    for (const Case& c : cases) {
      const std::string message = std::string("reject: ") + c.what;
      Check(!Loads(Write(folder, c)), message.c_str());
    }
  }
}

}  // namespace tone_test
