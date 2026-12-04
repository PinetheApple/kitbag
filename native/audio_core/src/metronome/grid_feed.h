#ifndef KITBAG_METRONOME_GRID_FEED_H
#define KITBAG_METRONOME_GRID_FEED_H

#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>

#include "metronome/grid_bars.h"
#include "metronome/metronome_types.h"
#include "rt/frame_clock.h"
#include "rt/rt_publisher.h"

namespace kitbag {

// App thread publishes; the callback reads only through LoadGrid.
class GridFeed {
 public:
  void SetGrid(
      std::unique_ptr<BeatGrid> grid,
      FrameClock clock,
      bool engine_running
  ) {
    if (grid != nullptr && grid->bars.size() != grid->beat_times_sec.size()) {
      grid->bars = GridBars({}, grid->beat_times_sec.size());
    }
    if (grid != nullptr) grid->click_epoch = ++click_epoch_;
    grid_.Publish(std::move(grid), clock, engine_running);
  }

  [[nodiscard]] bool SetGridDownbeats(
      std::span<const int32_t> downbeats,
      FrameClock clock,
      bool engine_running
  ) {
    const auto* node = grid_.Get();
    if (node == nullptr) return false;
    const size_t beats = node->value.beat_times_sec.size();
    if (!ValidDownbeats(downbeats, static_cast<int32_t>(beats))) return false;
    auto grid = std::make_unique<BeatGrid>(node->value);
    grid->bars = GridBars(downbeats, beats);
    grid_.Publish(std::move(grid), clock, engine_running);
    return true;
  }

  // Return to constant-tempo mode, keeping the click's phase: the first bpm_
  // click falls one whole beat after the last grid beat (SPEC.md §4.2.1).
  void ClearGrid(FrameClock clock, bool engine_running) {
    grid_.Publish(nullptr, clock, engine_running);
  }

  size_t retired_grids() const {
    return grid_.retired_size();
  }

 protected:
  const RtPublisher<BeatGrid>::Node* LoadGrid() const {
    return grid_.Get();
  }
  uint32_t click_epoch() const {
    return click_epoch_;
  }
  // The audio callback must be stopped.
  void ReclaimGrids() {
    grid_.ReclaimAll();
  }

 private:
  RtPublisher<BeatGrid> grid_;
  uint32_t click_epoch_ = 0;
};

}  // namespace kitbag

#endif  // KITBAG_METRONOME_GRID_FEED_H
