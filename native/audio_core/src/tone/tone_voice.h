#ifndef KITBAG_TONE_TONE_VOICE_H
#define KITBAG_TONE_TONE_VOICE_H

#include <array>
#include <cstddef>
#include <cstdint>

#include "tone/tone_crossfade.h"
#include "tone/tone_source.h"
#include "tone/tone_tables.h"
#include "tuner/tuning_mode.h"

namespace kitbag {

// Audio thread only. Gains crossfade from where they are to their new targets,
// so a chord's summed gain never exceeds one mid-change.
class ToneVoice {
 public:
  static constexpr uint32_t kNoToken = 0;
  static constexpr uint64_t kSustain = UINT64_MAX;

  void Init(double sample_rate, int32_t voice);

  void Begin(uint32_t token, uint64_t hold_frames, bool articulate);
  void Stop();
  void SetA4(double a4_hz);
  void SetNote(int32_t midi_note);
  void SetInterval(int32_t interval);
  void SetVoicing(int32_t voicing);
  void SetTimbre(int32_t timbre);
  void SetFineCents(double cents);
  void SetDetuneTarget(double cents);
  void SetLevel(double level);
  void UseBanks(const ToneSources::Banks& banks) {
    sources_.UseBanks(banks);
  }

  void Render(float* output, uint32_t frame_count, uint32_t channels);
  bool sounding() const {
    return gate_ || envelope_ > 0.0;
  }
  uint32_t TakeEndedToken();

 private:
  using Gains = std::array<double, tone::kMaxChordTones>;

  struct Pitch {
    int32_t note = KB_TONE_DEFAULT_NOTE;
    int32_t interval = tone::kUnison;
    int32_t voicing = KB_TONE_VOICING_ROOT;
    double fine_cents = 0.0;
    bool operator==(const Pitch&) const = default;
  };

  void Retune();
  void StepControls();
  void StepEnvelope();
  void StepOpen();
  void TakeEnvelope(int32_t timbre);
  void StepDip();
  void StepDetune();
  double NextSample();
  void RetargetGains();
  void SnapToTargets();
  void AdoptIfSilent();
  void Adopt();

  double sample_rate_ = 0.0;
  double ramp_step_ = 0.0;
  double attack_step_ = 0.0;
  double release_step_ = 0.0;
  double decay_rate_ = 0.0;
  double sustain_level_ = 1.0;
  bool holds_peak_ = false;
  double dip_rate_ = 0.0;
  double dip_step_ = 0.0;
  double detune_step_ = 0.0;

  double a4_hz_ = TuningMode::kDefaultA4Hz;
  Pitch pitch_;
  Pitch next_;
  double detune_cents_ = 0.0;
  double detune_target_ = 0.0;
  bool snap_detune_ = false;
  bool retune_ = true;

  double level_ = KB_TONE_DEFAULT_LEVEL;
  tone::Crossfade<tone::kMaxChordTones> gains_;
  ToneSources sources_;

  bool gate_ = false;
  bool dipping_ = false;
  bool attacking_ = true;
  double envelope_ = 0.0;
  uint64_t hold_frames_ = 0;
  uint32_t token_ = kNoToken;
  uint32_t ended_token_ = kNoToken;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_VOICE_H
