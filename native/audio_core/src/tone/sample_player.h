#ifndef KITBAG_TONE_SAMPLE_PLAYER_H
#define KITBAG_TONE_SAMPLE_PLAYER_H

#include "tone/sample_bank.h"

namespace kitbag {

// Audio thread only. A retune changes only the read rate, so the waveform never
// jumps; a move that leaves the zone is taken by a fresh player (Continue).
class SamplePlayer {
 public:
  void Init(double sample_rate);
  void Strike(const SampleBank* bank);
  void Continue(const SamplePlayer& from);
  void Tune(double hz);
  bool left_zone() const {
    return left_zone_;
  }
  double Next();

 private:
  const SampleZone* NearestZone() const;
  void PickZone();
  void Restart();
  void MoveToNearestZone();

  double sample_rate_ = 0.0;
  double hz_ = 0.0;
  const SampleBank* bank_ = nullptr;
  const SampleZone* zone_ = nullptr;
  double frames_per_hz_ = 0.0;
  double stay_low_hz_ = 0.0;
  double stay_high_hz_ = 0.0;
  bool struck_ = false;
  bool left_zone_ = false;
  double position_ = 0.0;
  double elapsed_seconds_ = 0.0;
  double seconds_per_frame_ = 0.0;
  double increment_ = 0.0;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_SAMPLE_PLAYER_H
