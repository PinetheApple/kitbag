#ifndef KITBAG_TONE_TONE_H
#define KITBAG_TONE_TONE_H

#include "kitbag_api.h"

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

#include "rt/frame_clock.h"
#include "rt/rt_publisher.h"
#include "rt/spsc_ring.h"
#include "tone/sample_bank.h"
#include "tone/tone_voice.h"

namespace kitbag {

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
  kb_result LoadInstrument(
      int32_t timbre,
      const char* directory,
      FrameClock clock,
      bool rt_reader_active
  );
  bool instrument_loaded(int32_t timbre) const;

  bool idle() const;
  bool is_sounding(int32_t voice) const;
  int32_t note(int32_t voice) const;
  int32_t interval(int32_t voice) const;
  int32_t voicing(int32_t voice) const;
  int32_t timbre(int32_t voice) const;
  double level(int32_t voice) const;

  void Render(float* output, uint32_t frame_count, uint32_t channels);
  // One consumer: Render from the callback, or from kb_engine_render's caller
  // (verify only); else the control thread under the lifecycle lock.
  void ApplyCommands();

 private:
  static constexpr size_t kCommandCapacity = KB_TONE_QUEUE_CALLS + 1;
  static_assert(std::atomic<double>::is_always_lock_free);

  struct Command {
    enum class Kind : uint8_t {
      kBegin,
      kStop,
      kNote,
      kInterval,
      kVoicing,
      kTimbre,
      kFineCents,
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
  kb_result Begin(int32_t voice, uint64_t hold_frames, int32_t articulate);
  kb_result Send(const Command& command);
  kb_result SendValue(Command::Kind kind, int32_t voice, int32_t value);
  kb_result SendAmount(Command::Kind kind, int32_t voice, double amount);
  uint32_t NextToken();
  void Apply(const Command& command);
  void Mirror(const Command& command);
  static void ApplyToVoice(ToneVoice& voice, const Command& command);
  void Publish(int32_t voice);
  static bool Sampled(int32_t timbre);
  ToneSources::Banks CurrentBanks() const;

  double sample_rate_;
  SpscRing<Command, kCommandCapacity> commands_;
  std::array<ToneVoice, kVoices> voices_{};
  uint32_t last_token_ = ToneVoice::kNoToken;
  std::array<std::atomic<uint32_t>, kVoices> intents_{};
  std::array<std::atomic<bool>, kVoices> sounding_{};
  std::array<std::atomic<double>, kVoices> detune_cents_{};

  struct Settings {
    std::atomic<int32_t> note{KB_TONE_DEFAULT_NOTE};
    std::atomic<int32_t> interval{0};
    std::atomic<int32_t> voicing{KB_TONE_VOICING_ROOT};
    std::atomic<int32_t> timbre{KB_TONE_TIMBRE_SINE};
    std::atomic<double> level{KB_TONE_DEFAULT_LEVEL};
  };
  std::array<Settings, kVoices> settings_{};
  std::array<RtPublisher<SampleBank>, tone::kTimbres> banks_;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_H
