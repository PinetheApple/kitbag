#ifndef KITBAG_TONE_TONE_VOICE_H
#define KITBAG_TONE_TONE_VOICE_H

#include <array>
#include <cstdint>

#include "tone/tone_tables.h"
#include "tuner/tuning_mode.h"

namespace kitbag {

// Audio thread only. Gains and partial weights crossfade from where they are to
// their new targets, so a chord's summed gain never exceeds one mid-change.
class ToneVoice {
 public:
  static constexpr uint32_t kNoToken = 0;
  static constexpr uint64_t kSustain = UINT64_MAX;
  static constexpr int32_t kDefaultNote = 57;
  static constexpr double kDefaultLevel = 0.5;

  void Init(double sample_rate);

  void Begin(uint32_t token, uint64_t hold_frames);
  void Stop();
  void SetA4(double a4_hz);
  void SetNote(int32_t midi_note);
  void SetInterval(int32_t interval);
  void SetVoicing(int32_t voicing);
  void SetTimbre(int32_t timbre);
  void SetFineCents(double cents);
  void SetDetuneCents(double cents);
  void SetLevel(double level);

  void Render(float* output, uint32_t frame_count, uint32_t channels);
  bool sounding() const {
    return gate_ || envelope_ > 0.0;
  }
  uint32_t TakeEndedToken();

 private:
  struct Crossfade {
    tone::Partials from{};
    tone::Partials to{};
    tone::Partials now{};
    double progress = 1.0;
    void Retarget(const tone::Partials& target);
    void Step(double step);
    void Finish();
  };

  void Retune();
  void StepControls();
  void StepEnvelope();
  void StepDetune();
  double NextSample();
  double ToneSample(int32_t tone) const;
  void RetargetGains();
  void SnapToTargets();

  double sample_rate_ = 0.0;
  double nyquist_hz_ = 0.0;
  double ramp_step_ = 0.0;
  double attack_step_ = 0.0;
  double release_step_ = 0.0;
  double detune_step_ = 0.0;

  double a4_hz_ = TuningMode::kDefaultA4Hz;
  int32_t note_ = kDefaultNote;
  int32_t interval_ = tone::kUnison;
  int32_t voicing_ = KB_TONE_VOICING_ROOT;
  double fine_cents_ = 0.0;
  double detune_cents_ = 0.0;
  double detune_target_ = 0.0;
  bool retune_ = true;

  double level_ = kDefaultLevel;
  Crossfade gains_;
  Crossfade partials_;

  std::array<double, tone::kMaxChordTones> phase_{};
  std::array<double, tone::kMaxChordTones> increment_{};
  std::array<int32_t, tone::kMaxChordTones> partial_limit_{};

  bool gate_ = false;
  double envelope_ = 0.0;
  uint64_t hold_frames_ = 0;
  uint32_t token_ = kNoToken;
  uint32_t ended_token_ = kNoToken;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_VOICE_H
