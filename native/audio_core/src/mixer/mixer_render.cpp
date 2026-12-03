#include <algorithm>
#include <cstring>
#include <utility>

#include "mixer/mixer.h"

namespace kitbag {

void Mixer::ApplyCommand(const Command& command) {
  Track& t = tracks_[command.track];
  switch (command.type) {
    case CommandType::kSetGain:
      t.gain.store(command.fvalue, std::memory_order_relaxed);
      return;
    case CommandType::kSetMute:
      t.mute.store(command.fvalue != 0.0f, std::memory_order_relaxed);
      return;
    case CommandType::kSetSolo:
      t.solo.store(command.fvalue != 0.0f, std::memory_order_relaxed);
      RecomputeAnySolo();
      return;
    case CommandType::kPlay:
    case CommandType::kPlayAt:
      ApplyTransportCommand(command);
      return;
    case CommandType::kStop:
    case CommandType::kPause:
      stops_.Acknowledge(command.stop_epoch);
      ApplyTransportCommand(command);
      return;
    case CommandType::kSetMasterGain:
      master_gain_.store(command.fvalue, std::memory_order_relaxed);
      return;
    case CommandType::kSetRate:
    case CommandType::kSetTrackPitch:
      ApplyStretchCommand(command);
      return;
  }
}

void Mixer::ApplyStretchCommand(const Command& command) {
  if (command.type == CommandType::kSetTrackPitch) {
    MoveToBus(tracks_[command.track], ClampPitch(command.fvalue));
    return;
  }
  rate_target_ = ClampRate(command.fvalue);
  rate_mirror_.store(rate_target_, std::memory_order_relaxed);
}

bool Mixer::AdoptPlan() {
  const auto* node = plans_.Get();
  if (node == nullptr ||
      node->generation == plan_generation_.load(std::memory_order_relaxed)) {
    return false;
  }
  const TransportPlan& plan = node->value;
  if (plan.kind == PlanKind::kHandOver) {
    JudgeHandOver(plan);
  } else {
    AdoptTransport(plan);
  }
  plan_generation_.store(node->generation, std::memory_order_release);
  return true;
}

// A keep counts on from where its head stood when the plan was built, so an
// old loop that wrapped meanwhile is never replayed; AlignTo skips the gap.
void Mixer::AdoptTransport(const TransportPlan& plan) {
  handover_pending_ = false;
  const int64_t now = transport_frame_.load(std::memory_order_relaxed);
  const bool keep = plan.kind == PlanKind::kKeep;
  if (keep) {
    stream_frame_ = plan.frame + std::max<int64_t>(now - plan.base, 0);
  } else {
    stream_frame_ = plan.frame;
    jump_base_.store(now, std::memory_order_relaxed);
    landed_on_end_ = false;
    engaged_.store(false, std::memory_order_relaxed);
    const bool over_user_jump = opens_on_jump_ && !continues_run_;
    continues_run_ = plan.continues_run && !over_user_jump;
    opens_on_jump_ = true;
  }
  layout_ = plan.layout;
  epoch_ = plan.epoch;
  if (keep && engaged_.load(std::memory_order_relaxed)) {
    PushRecord();
    return;
  }
  read_frame_.store(
      static_cast<uint64_t>(layout_.SongFrameAt(stream_frame_)),
      std::memory_order_relaxed
  );
  if (plan.primed) EngageAt(plan, 0);
}

bool Mixer::TransportFrameFor(
    const StreamingTrack::RtView& view,
    int64_t* frame
) const {
  if (view.source == nullptr) return false;
  if (view.stamp.epoch == epoch_) {
    *frame = stream_frame_;
    return true;
  }
  // Built by a keep whose plan has not landed: until it does, the song frame
  // now playing is that source's stream frame.
  if (!view.stamp.plays_early || view.stamp.epoch < epoch_) return false;
  *frame = layout_.SongFrameAt(stream_frame_);
  return true;
}

// Bounded: it discards at most what the ring holds, a constant. A source still
// behind afterwards stays silent and catches up over the next blocks.
bool Mixer::AlignTo(AudioSource& source, int64_t frame) {
  const int64_t lag = frame - static_cast<int64_t>(source.position());
  if (lag < 0) return false;
  auto left = std::min(lag, static_cast<int64_t>(source.buffered_frames()));
  while (left > 0) {
    const auto n = static_cast<uint32_t>(
        std::min<int64_t>(left, StreamingTrack::kMaxBlockFrames)
    );
    source.Read(scratch_.data(), n);
    left -= n;
  }
  return static_cast<int64_t>(source.position()) == frame;
}

void Mixer::SnapshotBuses() {
  for (int s = 0; s < kKeyBusCount; ++s) {
    const auto* node = buses_[bank_][s].Get();
    rt_buses_[s] = node == nullptr ? nullptr : node->value.bus.get();
  }
}

bool Mixer::BusesAgree(uint64_t generation) const {
  for (const KeyBus* bus : rt_buses_) {
    if (bus != nullptr && bus->generation != generation) return false;
  }
  return true;
}

// Only when a re-prime republished the bank this block was about to adopt:
// one silent block, and the newer plan lands at the next.
bool Mixer::HoldForBusSwitch() const {
  return engaged_.load(std::memory_order_relaxed) &&
         !BusesAgree(primed_generation_);
}

void Mixer::ApplyPendingCommands() {
  Command command;
  while (commands_.Pop(&command)) ApplyCommand(command);
  stops_.TakeStop([this](Halt) {
    ApplyTransportCommand({CommandType::kPause});
  });
}

void Mixer::RecomputeAnySolo() {
  bool any = false;
  const int count = track_count_.load(std::memory_order_relaxed);
  for (int i = 0; i < count; ++i) {
    if (tracks_[i].stream->ready() &&
        tracks_[i].solo.load(std::memory_order_relaxed)) {
      any = true;
      break;
    }
  }
  any_solo_.store(any, std::memory_order_relaxed);
}

void Mixer::MixTrack(
    Track& tr,
    float* output,
    uint32_t frame_count,
    bool any_solo
) {
  // Drain first unconditionally: a muted or soloed-out track must still advance
  // so unmuting resumes in sync rather than replaying (SPEC.md §4.4).
  const StreamingTrack::RtView view = tr.stream->rt_view();
  int64_t frame = 0;
  if (!TransportFrameFor(view, &frame)) return;
  if (view.stamp.align && !AlignTo(*view.source, frame)) return;
  const uint32_t got = view.source->Read(scratch_.data(), frame_count);
  if (any_solo && !tr.solo.load(std::memory_order_relaxed)) return;
  if (tr.mute.load(std::memory_order_relaxed)) return;
  const float gain = tr.gain.load(std::memory_order_relaxed) *
                     master_gain_.load(std::memory_order_relaxed);
  if (gain <= 0.0f) return;
  StreamingTrack::AddToOutput(
      scratch_.data(),
      view.channels,
      got,
      output,
      gain
  );
}

void Mixer::MixAllTracks(float* output, uint32_t frame_count, bool any_solo) {
  const int count = track_count_.load(std::memory_order_relaxed);
  for (int t = 0; t < count; ++t) {
    MixTrack(tracks_[t], output, frame_count, any_solo);
  }
}

// The transport is the longest loaded track, not what was audible: mute, solo
// and zero gain must not end playback (SPEC.md §4.4). A loop never reaches it.
void Mixer::AdvanceTransport(uint32_t frame_count) {
  const auto longest =
      static_cast<int64_t>(longest_frames_.load(std::memory_order_relaxed));
  int64_t advance = frame_count;
  if (!layout_.looping) {
    advance = std::clamp<int64_t>(longest - stream_frame_, 0, frame_count);
  }
  if (advance == 0) {
    EndRun();
    return;
  }
  song_clock_ = {
      .playing = true,
      .opens_on_jump = std::exchange(opens_on_jump_, false),
      .continues_run = std::exchange(continues_run_, false),
      .first = stream_frame_,
      .frames = static_cast<uint32_t>(advance),
      .layout = layout_
  };
  stream_frame_ += advance;
  landed_on_end_ = !layout_.looping && stream_frame_ == longest;
  transport_frame_.store(
      transport_frame_.load(std::memory_order_relaxed) + advance,
      std::memory_order_relaxed
  );
  read_frame_.store(
      static_cast<uint64_t>(layout_.SongFrameAt(stream_frame_)),
      std::memory_order_relaxed
  );
}

void Mixer::EndRun() {
  playing_.store(false, std::memory_order_relaxed);
  if (std::exchange(landed_on_end_, false)) {
    end_count_.fetch_add(1, std::memory_order_relaxed);
  }
}

void Mixer::PlayBlock(float* output, uint32_t frame_count) {
  const bool any_solo = any_solo_.load(std::memory_order_relaxed);
  if (engaged_.load(std::memory_order_relaxed)) {
    StretchBlock(output, frame_count, any_solo);
    return;
  }
  if (handover_pending_ && HandOverBlock(output, frame_count, any_solo)) return;
  MixAllTracks(output, frame_count, any_solo);
  AdvanceTransport(frame_count);
}

void Mixer::Process(
    float* output,
    uint32_t frame_count,
    uint64_t block_start_frame
) {
  // Memset, not accumulate: Engine::Render relies on this clearing whatever it
  // wrote before the call.
  std::memset(output, 0, static_cast<size_t>(frame_count) * 2 * sizeof(float));
  // Drain first so a seek/stop/pause applies this block even while paused, and
  // so read_frame_ is written only from here.
  ApplyPendingCommands();
  AdoptPlan();
  if (snapshot_hook_) snapshot_hook_();
  SnapshotBuses();
  // A plan is published before the bank it replaces is freed, so a bank freed
  // under the snapshot means its successor's plan is already readable.
  if (AdoptPlan()) SnapshotBuses();
  song_clock_.playing = false;
  song_clock_.start_index = 0;
  // Scratch is sized to kMaxBlockFrames at setup; a wider block cannot be
  // drained without allocating, which the callback must never do.
  if (frame_count > StreamingTrack::kMaxBlockFrames) return;
  if (HoldForBusSwitch()) return;
  const uint32_t lead = StartPendingPlay(block_start_frame, frame_count);
  if (!playing_.load(std::memory_order_relaxed)) return;
  PlayBlock(output + static_cast<size_t>(lead) * 2, frame_count - lead);
  song_clock_.start_index = lead;
}

}  // namespace kitbag
