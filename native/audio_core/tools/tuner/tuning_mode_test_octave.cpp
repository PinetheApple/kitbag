// One-note target (kb_tuner_set_target_note): a note an octave or a fifth from
// the target, clean or harmonic-rich, is measured and never read in band.
#include <array>

#include "tuning_mode_test_support.h"

namespace tuning_test {
namespace {

constexpr int kPartials = 5;
using Partials = std::array<double, kPartials>;

// A sung vowel's second partial can outweigh its fundamental; that is the
// timbre most likely to read an octave up.
constexpr Partials kTimbres[] = {
    {1.0, 0.0, 0.0, 0.0, 0.0},
    {1.0, 0.5, 0.25, 0.125, 0.0625},
    {0.4, 1.0, 0.7, 0.5, 0.3},
};

class PartialOsc {
 public:
  explicit PartialOsc(const Partials& amplitudes) : amplitudes_(amplitudes) {}
  float Next(double hz) {
    constexpr double kGain = 0.15;
    double sum = 0.0;
    for (int k = 1; k <= kPartials; ++k) {
      sum += amplitudes_[k - 1] * std::sin(kTau * k * phase_);
    }
    phase_ += hz / kSampleRate;
    phase_ -= std::floor(phase_);
    return static_cast<float>(sum * kGain);
  }

 private:
  Partials amplitudes_;
  double phase_ = 0.0;
};

Log Measure(int32_t target, int32_t offset, const Partials& timbre) {
  Begin(KB_TUNER_INSTRUMENT_OTHER, &target, 1);
  if (kb_tuner_set_target_note(g_engine, target) != KB_OK) {
    std::fprintf(stderr, "SETUP FAILED: one-note target rejected\n");
    ++kitbag_test::g_failures;
  }
  Log log;
  PartialOsc osc(timbre);
  const double hz = MidiHz(target + offset);
  Feed(&log, 1.5, [&] { return osc.Next(hz); });
  return log;
}

StatePred ReadsAt(int32_t target, double cents) {
  return [=](const kb_tuner_state& s) {
    return s.can_hear_note == 1 && s.target_midi == target &&
           std::fabs(s.tuning_error_cents - cents) <= 1.0;
  };
}

bool OutOfBand(const kb_tuner_state& s) {
  return s.can_hear_note == 0 ||
         std::fabs(s.tuning_error_cents) > s.in_tune_threshold_cents;
}

void ExpectEveryReads(int32_t target, int32_t offset, double cents) {
  for (const Partials& timbre : kTimbres) {
    const Log log = Measure(target, offset, timbre);
    if (HoldsFrom(log, IndexAt(log, 0.6), ReadsAt(target, cents))) continue;
    Expect(
        false,
        log,
        "one-note MIDI %d, tone %+d st -> reads %+.0fc",
        target,
        offset,
        cents
    );
    return;
  }
  Expect(
      true,
      {},
      "one-note MIDI %d, tone %+d st -> reads %+.0fc",
      target,
      offset,
      cents
  );
}

// From the first hop, where the reads check does not look: a vowel an octave
// below puts its strongest partial on the target itself.
void ExpectEveryOutOfBand(int32_t target, int32_t offset) {
  for (const Partials& timbre : kTimbres) {
    const Log log = Measure(target, offset, timbre);
    if (HoldsFrom(log, 0, OutOfBand)) continue;
    Expect(
        false,
        log,
        "one-note MIDI %d, tone %+d st -> never in band",
        target,
        offset
    );
    return;
  }
  Expect(
      true,
      {},
      "one-note MIDI %d, tone %+d st -> never in band",
      target,
      offset
  );
}

bool NeverHeard(const Log& log) {
  return HoldsFrom(log, 0, [](auto& s) { return s.can_hear_note == 0; });
}

// The wider range comes only from kb_tuner_set_target_note: a one-string
// tuning chosen by string, and a guitar's manual E4, still drop E5 (P7).
void StringTargetsKeepTheirRange() {
  constexpr int32_t kE4 = 64;
  constexpr int32_t kOctave = 12;
  const double e5_hz = MidiHz(kE4 + kOctave);
  Begin(KB_TUNER_INSTRUMENT_OTHER, &kE4, 1);
  kb_tuner_set_target_string(g_engine, 0);
  Log one_string;
  ToneOsc one_osc;
  FeedTone(&one_string, &one_osc, 1.5, e5_hz);
  Expect(
      NeverHeard(one_string),
      one_string,
      "one-string E4 by string: E5 unheard"
  );
  BeginManual(kStringE4);
  Log guitar;
  ToneOsc guitar_osc;
  FeedTone(&guitar, &guitar_osc, 1.5, e5_hz);
  Expect(NeverHeard(guitar), guitar, "guitar manual E4: E5 unheard");
}

void RejectsBadNotes() {
  constexpr int32_t kAboveMidi = 128;
  constexpr int32_t kValidMidi = 64;
  const bool ok =
      kb_tuner_set_target_note(g_engine, kAboveMidi) ==
          KB_ERROR_INVALID_ARGUMENT &&
      kb_tuner_set_target_note(g_engine, -1) == KB_ERROR_INVALID_ARGUMENT &&
      kb_tuner_set_target_note(nullptr, kValidMidi) ==
          KB_ERROR_INVALID_ARGUMENT;
  Check(ok, "set_target_note: MIDI 128, -1 and a null engine rejected");
}

}  // namespace

void RunOctaveTests() {
  StringTargetsKeepTheirRange();
  RejectsBadNotes();
  for (const int32_t target : {64, 57, 69}) {
    ExpectEveryReads(target, 0, 0.0);
    ExpectEveryReads(target, -12, -1200.0);
    ExpectEveryOutOfBand(target, -12);
    ExpectEveryReads(target, -7, -700.0);
    ExpectEveryReads(target, 12, 1200.0);
    ExpectEveryReads(target, 7, 700.0);
  }
}

}  // namespace tuning_test
