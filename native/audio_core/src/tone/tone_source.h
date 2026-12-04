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
// arriving mid-crossfade waits for it to end, so no source is cut off. Each
// tone has two sample players, so recordings crossfade into recordings too.
class ToneSources {
 public:
  struct BankView {
    const SampleBank* bank = nullptr;
    uint64_t generation = 0;
  };
  using Banks = std::array<BankView, tone::kTimbres>;

  void Init(double sample_rate);
  void UseBanks(const Banks& banks);
  void Strike(int32_t tone);
  void SetTimbre(int32_t timbre);
  void Snap();
  void Tune(int32_t tone, double hz);
  void Step(double ramp_step);
  double Sample(int32_t tone);
  bool crossfading() const {
    return blend_ < 1.0;
  }

 private:
  enum class Kind : uint8_t { kAdditive, kPad, kSample };
  struct Source {
    Kind kind = Kind::kAdditive;
    int32_t slot = 0;
    int32_t timbre = 0;
    uint64_t generation = 0;
    bool operator==(const Source&) const = default;
  };
  static constexpr int32_t kSlots = 2;

  Source Wanted() const;
  void BeginFade(const Source& to);
  void TuneAll(const Source& source);
  void TuneSource(const Source& source, int32_t tone);
  void StrikeSlot(int32_t slot);
  void ContinueInOtherSlot();
  bool AdditiveAudible() const;
  double Render(const Source& source, int32_t tone);
  double Additive(int32_t tone);

  double sample_rate_ = 0.0;
  tone::Crossfade<tone::kPartials> partials_;
  std::array<double, tone::kMaxChordTones> hz_{};
  std::array<double, tone::kMaxChordTones> phase_{};
  std::array<double, tone::kMaxChordTones> increment_{};
  std::array<int32_t, tone::kMaxChordTones> partial_limit_{};
  std::array<PadTone, tone::kMaxChordTones> pads_{};
  std::array<std::array<SamplePlayer, tone::kMaxChordTones>, kSlots> players_{};
  Banks banks_{};
  int32_t timbre_ = KB_TONE_TIMBRE_SINE;

  Source now_;
  Source fading_;
  double blend_ = 1.0;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_SOURCE_H
