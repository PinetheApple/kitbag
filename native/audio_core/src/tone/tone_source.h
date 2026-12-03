#ifndef KITBAG_TONE_TONE_SOURCE_H
#define KITBAG_TONE_TONE_SOURCE_H

#include <array>
#include <cstdint>

#include "tone/sample_player.h"
#include "tone/tone_crossfade.h"
#include "tone/tone_pad.h"
#include "tone/tone_tables.h"

namespace kitbag {

// Audio thread only. A change of source crossfades the two over a ramp; one
// arriving mid-crossfade waits for it to end, so no source is cut off.
class ToneSources {
 public:
  using Banks = std::array<const SampleBank*, tone::kTimbres>;

  void Init(double sample_rate);
  void UseBanks(const Banks& banks);
  void Strike(int32_t tone);
  void SetTimbre(int32_t timbre);
  void Snap();
  void Tune(int32_t tone, double hz);
  void Step(double ramp_step);
  double Sample(int32_t tone);

 private:
  enum class Kind : uint8_t { kAdditive, kPad, kSample };

  Kind KindOf(int32_t timbre) const;
  void StrikeAll();
  bool AdditiveAudible() const;
  double Render(Kind kind, int32_t tone);
  double Additive(int32_t tone);

  double sample_rate_ = 0.0;
  tone::Crossfade<tone::kPartials> partials_;
  std::array<double, tone::kMaxChordTones> phase_{};
  std::array<double, tone::kMaxChordTones> increment_{};
  std::array<int32_t, tone::kMaxChordTones> partial_limit_{};
  std::array<PadTone, tone::kMaxChordTones> pads_{};
  std::array<SamplePlayer, tone::kMaxChordTones> players_{};
  Banks banks_{};
  int32_t timbre_ = KB_TONE_TIMBRE_SINE;

  Kind kind_ = Kind::kAdditive;
  Kind fading_ = Kind::kAdditive;
  Kind wanted_ = Kind::kAdditive;
  double blend_ = 1.0;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_SOURCE_H
