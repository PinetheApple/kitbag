#include "kitbag_api.h"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

namespace {

constexpr uint32_t kBlockFrames = 480;
constexpr int kBlocks = 2000;
constexpr int kChordTones = 3;
constexpr double kBlockMicros = 10000.0;

const char* const kNames[] = KB_TONE_TIMBRE_NAMES;

const char* const kAssets[] = KB_TONE_TIMBRE_ASSETS;
constexpr int32_t kSampled[] = KB_TONE_TIMBRE_SAMPLED;

void Load(kb_engine* engine) {
  for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
    if (kSampled[timbre] == 0) continue;
    const std::string folder =
        std::string(KITBAG_INSTRUMENT_ASSETS) + "/" + kAssets[timbre];
    kb_tone_load_instrument(engine, timbre, folder.c_str());
  }
}

double MicrosPerBlock(int32_t timbre, bool gliding) {
  constexpr double kGlideCents = 100.0;
  constexpr int kGlideBlocks = 25;
  kb_engine* engine = nullptr;
  if (kb_engine_create(&engine) != KB_OK) return 0.0;
  kb_engine_reserve_render_frames(engine, kBlockFrames);
  Load(engine);
  kb_tone_set_timbre(engine, KB_TONE_VOICE_NOTE, timbre);
  kb_tone_set_voicing(engine, KB_TONE_VOICE_NOTE, KB_TONE_VOICING_MAJOR);
  kb_tone_start(engine, KB_TONE_VOICE_NOTE);
  std::vector<float> block(static_cast<size_t>(kBlockFrames) * 2);
  const auto start = std::chrono::steady_clock::now();
  for (int i = 0; i < kBlocks; ++i) {
    if (gliding && i % kGlideBlocks == 0) {
      const double cents =
          (i / kGlideBlocks) % 2 == 0 ? kGlideCents : -kGlideCents;
      kb_tone_set_detune_cents(engine, KB_TONE_VOICE_NOTE, cents);
    }
    kb_engine_render(engine, block.data(), kBlockFrames);
  }
  const auto took = std::chrono::steady_clock::now() - start;
  kb_engine_destroy(engine);
  return std::chrono::duration<double, std::micro>(took).count() / kBlocks;
}

}  // namespace

double LevelDb(int32_t timbre) {
  constexpr double kStruckFrom = 0.05;
  constexpr double kSustainFrom = 1.0;
  constexpr double kWindow = 0.5;
  constexpr double kRate = 48000.0;
  constexpr int32_t kA3 = 57;
  kb_engine* engine = nullptr;
  if (kb_engine_create(&engine) != KB_OK) return 0.0;
  kb_engine_reserve_render_frames(engine, kBlockFrames);
  Load(engine);
  kb_tone_set_timbre(engine, KB_TONE_VOICE_NOTE, timbre);
  kb_tone_set_note(engine, KB_TONE_VOICE_NOTE, kA3);
  kb_tone_set_level(engine, KB_TONE_VOICE_NOTE, 1.0);
  kb_tone_start(engine, KB_TONE_VOICE_NOTE);
  const bool struck =
      timbre == KB_TONE_TIMBRE_PIANO || timbre == KB_TONE_TIMBRE_GUITAR;
  const auto from =
      static_cast<size_t>((struck ? kStruckFrom : kSustainFrom) * kRate);
  const auto to = from + static_cast<size_t>(kWindow * kRate);
  std::vector<float> block(static_cast<size_t>(kBlockFrames) * 2);
  double sum = 0.0;
  for (size_t done = 0; done < to; done += kBlockFrames) {
    kb_engine_render(engine, block.data(), kBlockFrames);
    for (size_t i = 0; i < kBlockFrames; ++i) {
      if (done + i >= from && done + i < to) sum += block[i * 2] * block[i * 2];
    }
  }
  kb_engine_destroy(engine);
  return 10.0 * std::log10(sum / static_cast<double>(to - from));
}

int main() {
  std::printf("timbre    dBFS RMS at full level (A3)\n");
  for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
    std::printf("%-8s  %6.2f\n", kNames[timbre], LevelDb(timbre));
  }
  std::printf(
      "timbre    us/block steady  us/block gliding  (3 tones, %% of 10 ms)\n"
  );
  for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
    const double steady = MicrosPerBlock(timbre, false);
    const double gliding = MicrosPerBlock(timbre, true);
    std::printf(
        "%-8s  %15.2f  %16.2f  (%.3f %%)\n",
        kNames[timbre],
        steady,
        gliding,
        100.0 * gliding / kBlockMicros
    );
  }
  return 0;
}
