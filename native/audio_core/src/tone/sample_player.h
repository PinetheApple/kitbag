#ifndef KITBAG_TONE_SAMPLE_PLAYER_H
#define KITBAG_TONE_SAMPLE_PLAYER_H

#include "tone/sample_bank.h"

namespace kitbag {

// Audio thread only. The zone is picked at the strike and kept for the note;
// a retune changes only the read rate, so the waveform never jumps.
class SamplePlayer {
 public:
  void Init(double sample_rate);
  void Strike();
  void Tune(double hz);
  double Next(const SampleBank* bank);

 private:
  void Start(const SampleBank& bank);
  void Rate();

  double sample_rate_ = 0.0;
  double hz_ = 0.0;
  const SampleZone* zone_ = nullptr;
  const SampleBank* bank_ = nullptr;
  bool struck_ = false;
  double position_ = 0.0;
  double increment_ = 0.0;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_SAMPLE_PLAYER_H
