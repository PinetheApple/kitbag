#ifndef KITBAG_TONE_TONE_H
#define KITBAG_TONE_TONE_H

#include "kitbag_api.h"

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

#include "rt/spsc_ring.h"
#include "tone/tone_voice.h"

namespace kitbag {

// Setters run on one app thread and reach the voices through the ring; the
// callback publishes sounding_ once per block. Thread contract: kitbag_tone_api.h.
class Tone {
 public:
  static constexpr int32_t kVoices = KB_TONE_VOICES;

  explicit Tone(uint32_t sample_rate);

  kb_result Start(int32_t voice);
  kb_result Play(int32_t voice, double length_ms);
  kb_result Stop(int32_t voice);
  kb_result SetNote(int32_t voice, int32_t midi_note);
  kb_result SetInterval(int32_t voice, int32_t interval);
  kb_result SetVoicing(int32_t voice, int32_t voicing);
  kb_result SetTimbre(int32_t voice, int32_t timbre);
  kb_result SetFineCents(int32_t voice, double cents);
  kb_result SetDetuneCents(int32_t voice, double cents);
  kb_result SetLevel(int32_t voice, double level);
  kb_result SetA4(double a4_hz);

  bool idle() const;
  bool is_sounding(int32_t voice) const;

  void Render(float* output, uint32_t frame_count, uint32_t channels);

 private:
  static constexpr size_t kCommandCapacity = 64;

  struct Command {
    enum class Kind : uint8_t {
      kBegin,
      kStop,
      kNote,
      kInterval,
      kVoicing,
      kTimbre,
      kFineCents,
      kDetuneCents,
      kLevel,
      kA4
    };
    Kind kind = Kind::kStop;
    int32_t voice = 0;
    int32_t value = 0;
    double amount = 0.0;
    uint32_t token = ToneVoice::kNoToken;
    uint64_t hold_frames = 0;
  };

  static bool ValidVoice(int32_t voice) {
    return voice >= 0 && voice < kVoices;
  }
  kb_result Begin(int32_t voice, uint64_t hold_frames);
  kb_result Send(const Command& command);
  kb_result SendValue(Command::Kind kind, int32_t voice, int32_t value);
  kb_result SendAmount(Command::Kind kind, int32_t voice, double amount);
  uint32_t NextToken();
  void ApplyCommands();
  void Apply(const Command& command);
  static void ApplyToVoice(ToneVoice& voice, const Command& command);
  void Publish(int32_t voice);

  double sample_rate_;
  SpscRing<Command, kCommandCapacity> commands_;
  std::array<ToneVoice, kVoices> voices_{};
  uint32_t last_token_ = ToneVoice::kNoToken;
  std::array<std::atomic<uint32_t>, kVoices> intents_{};
  std::array<std::atomic<bool>, kVoices> sounding_{};
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_H
