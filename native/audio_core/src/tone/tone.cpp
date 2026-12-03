#include "tone/tone.h"

#include <algorithm>
#include <cmath>
#include <memory>
#include <ratio>
#include <string>

#include "tone/tone_tables.h"
#include "tuner/tuning_mode.h"

namespace kitbag {

namespace {

bool ValidCents(double cents, double limit) {
  return std::isfinite(cents) && std::fabs(cents) <= limit;
}

constexpr int32_t kArticulate = 1;
constexpr int32_t kNoSetting = KB_TONE_NO_SETTING;

bool InRange(int32_t value, int32_t count) {
  return value >= 0 && value < count;
}

}  // namespace

Tone::Tone(uint32_t sample_rate) : sample_rate_(sample_rate) {
  for (int32_t voice = 0; voice < kVoices; ++voice) {
    voices_[voice].Init(sample_rate_, voice == KB_TONE_VOICE_DRONE);
  }
}

kb_result Tone::Start(int32_t voice) {
  return Begin(voice, ToneVoice::kSustain, 0);
}

kb_result Tone::Play(int32_t voice, double length_ms) {
  if (!std::isfinite(length_ms) || length_ms <= 0.0 ||
      length_ms > KB_TONE_MAX_NOTE_MS) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  const double frames = length_ms * sample_rate_ / std::milli::den;
  const auto hold_frames = static_cast<uint64_t>(std::llround(frames));
  return Begin(voice, hold_frames, kArticulate);
}

kb_result Tone::Stop(int32_t voice) {
  if (!ValidVoice(voice)) return KB_ERROR_INVALID_ARGUMENT;
  const kb_result sent = Send({.kind = Command::Kind::kStop, .voice = voice});
  if (sent == KB_OK) intents_[voice].store(ToneVoice::kNoToken);
  return sent;
}

// Intent goes up before the push, or an idle check between the two would take
// a queued start for idle; a failed push hands the old intent back.
kb_result Tone::Begin(int32_t voice, uint64_t hold_frames, int32_t articulate) {
  if (!ValidVoice(voice)) return KB_ERROR_INVALID_ARGUMENT;
  const uint32_t token = NextToken();
  const uint32_t previous = intents_[voice].exchange(token);
  const Command command{
      .kind = Command::Kind::kBegin,
      .voice = voice,
      .value = articulate,
      .token = token,
      .hold_frames = hold_frames
  };
  if (commands_.Push(command)) return KB_OK;
  uint32_t expected = token;
  intents_[voice].compare_exchange_strong(expected, previous);
  return KB_ERROR_BUSY;
}

kb_result Tone::SetNote(int32_t voice, int32_t midi_note) {
  if (!InRange(midi_note, TuningMode::kMaxMidi + 1)) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  return SendValue(Command::Kind::kNote, voice, midi_note);
}

kb_result Tone::SetInterval(int32_t voice, int32_t interval) {
  if (!InRange(interval, tone::kIntervals)) return KB_ERROR_INVALID_ARGUMENT;
  return SendValue(Command::Kind::kInterval, voice, interval);
}

kb_result Tone::SetVoicing(int32_t voice, int32_t voicing) {
  if (!InRange(voicing, tone::kVoicings)) return KB_ERROR_INVALID_ARGUMENT;
  return SendValue(Command::Kind::kVoicing, voice, voicing);
}

kb_result Tone::SetTimbre(int32_t voice, int32_t timbre) {
  if (!InRange(timbre, tone::kTimbres)) return KB_ERROR_INVALID_ARGUMENT;
  return SendValue(Command::Kind::kTimbre, voice, timbre);
}

kb_result Tone::SetFineCents(int32_t voice, double cents) {
  if (!ValidCents(cents, KB_TONE_MAX_CENTS)) return KB_ERROR_INVALID_ARGUMENT;
  return SendAmount(Command::Kind::kFineCents, voice, cents);
}

kb_result Tone::SetDetuneCents(int32_t voice, double cents) {
  if (!ValidVoice(voice) || !ValidCents(cents, KB_TONE_MAX_DETUNE_CENTS)) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  detune_cents_[voice].store(cents, std::memory_order_relaxed);
  return KB_OK;
}

kb_result Tone::SetLevel(int32_t voice, double level) {
  if (!std::isfinite(level)) return KB_ERROR_INVALID_ARGUMENT;
  return SendAmount(Command::Kind::kLevel, voice, std::clamp(level, 0.0, 1.0));
}

kb_result Tone::SetA4(double a4_hz) {
  if (!std::isfinite(a4_hz)) return KB_ERROR_INVALID_ARGUMENT;
  const double clamped =
      std::clamp(a4_hz, TuningMode::kMinA4Hz, TuningMode::kMaxA4Hz);
  return Send({.kind = Command::Kind::kA4, .amount = clamped});
}

bool Tone::Sampled(int32_t timbre) {
  return timbre == KB_TONE_TIMBRE_PIANO || timbre == KB_TONE_TIMBRE_GUITAR ||
         timbre == KB_TONE_TIMBRE_STRINGS;
}

kb_result Tone::LoadInstrument(
    int32_t timbre,
    const char* directory,
    FrameClock clock,
    bool rt_reader_active
) {
  if (!Sampled(timbre) || directory == nullptr) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  if (instrument_loaded(timbre)) return KB_OK;
  auto bank = std::make_unique<SampleBank>();
  if (!LoadSampleBank(directory, sample_rate_, bank.get())) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  banks_[timbre].Publish(std::move(bank), clock, rt_reader_active);
  return KB_OK;
}

bool Tone::instrument_loaded(int32_t timbre) const {
  return InRange(timbre, tone::kTimbres) && banks_[timbre].Get() != nullptr;
}

ToneSources::Banks Tone::CurrentBanks() const {
  ToneSources::Banks banks{};
  for (int32_t timbre = 0; timbre < tone::kTimbres; ++timbre) {
    const auto* node = banks_[timbre].Get();
    banks[timbre] = node == nullptr ? nullptr : &node->value;
  }
  return banks;
}

kb_result Tone::SendValue(Command::Kind kind, int32_t voice, int32_t value) {
  if (!ValidVoice(voice)) return KB_ERROR_INVALID_ARGUMENT;
  return Send({.kind = kind, .voice = voice, .value = value});
}

kb_result Tone::SendAmount(Command::Kind kind, int32_t voice, double amount) {
  if (!ValidVoice(voice)) return KB_ERROR_INVALID_ARGUMENT;
  return Send({.kind = kind, .voice = voice, .amount = amount});
}

kb_result Tone::Send(const Command& command) {
  return commands_.Push(command) ? KB_OK : KB_ERROR_BUSY;
}

uint32_t Tone::NextToken() {
  if (++last_token_ == ToneVoice::kNoToken) ++last_token_;
  return last_token_;
}

bool Tone::idle() const {
  for (int32_t voice = 0; voice < kVoices; ++voice) {
    if (intents_[voice].load() != ToneVoice::kNoToken) return false;
    if (sounding_[voice].load(std::memory_order_acquire)) return false;
  }
  return true;
}

bool Tone::is_sounding(int32_t voice) const {
  return ValidVoice(voice) && sounding_[voice].load(std::memory_order_acquire);
}

// Detune is read after the drain: a detune stored before a queued start is
// then visible, and the start snaps to it.
void Tone::Render(float* output, uint32_t frame_count, uint32_t channels) {
  ApplyCommands();
  for (int32_t voice = 0; voice < kVoices; ++voice) {
    voices_[voice].SetDetuneTarget(
        detune_cents_[voice].load(std::memory_order_relaxed)
    );
    voices_[voice].Render(output, frame_count, channels);
    Publish(voice);
  }
}

void Tone::Publish(int32_t voice) {
  uint32_t ended = voices_[voice].TakeEndedToken();
  if (ended != ToneVoice::kNoToken) {
    intents_[voice].compare_exchange_strong(ended, ToneVoice::kNoToken);
  }
  sounding_[voice].store(voices_[voice].sounding(), std::memory_order_release);
}

int32_t Tone::note(int32_t voice) const {
  return ValidVoice(voice) ? settings_[voice].note.load() : kNoSetting;
}

int32_t Tone::interval(int32_t voice) const {
  return ValidVoice(voice) ? settings_[voice].interval.load() : kNoSetting;
}

int32_t Tone::voicing(int32_t voice) const {
  return ValidVoice(voice) ? settings_[voice].voicing.load() : kNoSetting;
}

int32_t Tone::timbre(int32_t voice) const {
  return ValidVoice(voice) ? settings_[voice].timbre.load() : kNoSetting;
}

double Tone::level(int32_t voice) const {
  return ValidVoice(voice) ? settings_[voice].level.load() : 0.0;
}

void Tone::Mirror(const Command& command) {
  Settings& settings = settings_[command.voice];
  switch (command.kind) {
    case Command::Kind::kNote:
      return settings.note.store(command.value);
    case Command::Kind::kInterval:
      return settings.interval.store(command.value);
    case Command::Kind::kVoicing:
      return settings.voicing.store(command.value);
    case Command::Kind::kTimbre:
      return settings.timbre.store(command.value);
    case Command::Kind::kLevel:
      return settings.level.store(command.amount);
    default:
      return;
  }
}

// Banks are read before the commands, so a start right after a load sounds the
// recording from its first frame rather than crossfading in from the stand-in.
void Tone::ApplyCommands() {
  const ToneSources::Banks banks = CurrentBanks();
  for (ToneVoice& voice : voices_) voice.UseBanks(banks);
  Command command;
  while (commands_.Pop(&command)) Apply(command);
}

void Tone::Apply(const Command& command) {
  if (command.kind != Command::Kind::kA4) {
    ApplyToVoice(voices_[command.voice], command);
    Mirror(command);
    return;
  }
  for (ToneVoice& voice : voices_) ApplyToVoice(voice, command);
}

void Tone::ApplyToVoice(ToneVoice& voice, const Command& command) {
  switch (command.kind) {
    case Command::Kind::kBegin:
      return voice.Begin(
          command.token,
          command.hold_frames,
          command.value == kArticulate
      );
    case Command::Kind::kStop:
      return voice.Stop();
    case Command::Kind::kNote:
      return voice.SetNote(command.value);
    case Command::Kind::kInterval:
      return voice.SetInterval(command.value);
    case Command::Kind::kVoicing:
      return voice.SetVoicing(command.value);
    case Command::Kind::kTimbre:
      return voice.SetTimbre(command.value);
    case Command::Kind::kFineCents:
      return voice.SetFineCents(command.amount);
    case Command::Kind::kLevel:
      return voice.SetLevel(command.amount);
    case Command::Kind::kA4:
      return voice.SetA4(command.amount);
  }
}

}  // namespace kitbag
