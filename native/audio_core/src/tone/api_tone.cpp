#include "kitbag_api.h"

#include <memory>
#include <utility>

#include "api/api_engine.h"
#include "tone/sample_bank.h"
#include "tone/tone_tables.h"

using kitbag::ToEngine;

struct kb_tone_bank {
  kitbag::SampleBank bank;
};

namespace {

template <typename Call>
kb_result WithTone(kb_engine* engine, Call call) {
  if (engine == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  return ToEngine(engine)->SendTone(call);
}

template <typename Read>
auto ReadTone(
    const kb_engine* engine,
    Read read,
    decltype(read(nullptr)) none
) {
  return engine == nullptr ? none : read(&ToEngine(engine)->tone());
}

}  // namespace

extern "C" {

kb_result kb_tone_start(kb_engine* engine, int32_t voice) {
  return WithTone(engine, [=](kitbag::Tone& t) { return t.Start(voice); });
}

kb_result kb_tone_play(kb_engine* engine, int32_t voice, double length_ms) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.Play(voice, length_ms);
  });
}

kb_result kb_tone_stop(kb_engine* engine, int32_t voice) {
  return WithTone(engine, [=](kitbag::Tone& t) { return t.Stop(voice); });
}

kb_result
kb_tone_set_note(kb_engine* engine, int32_t voice, int32_t midi_note) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetNote(voice, midi_note);
  });
}

kb_result
kb_tone_set_interval(kb_engine* engine, int32_t voice, int32_t interval) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetInterval(voice, interval);
  });
}

kb_result
kb_tone_set_voicing(kb_engine* engine, int32_t voice, int32_t voicing) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetVoicing(voice, voicing);
  });
}

kb_result kb_tone_set_timbre(kb_engine* engine, int32_t voice, int32_t timbre) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetTimbre(voice, timbre);
  });
}

kb_result
kb_tone_set_fine_cents(kb_engine* engine, int32_t voice, double cents) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetFineCents(voice, cents);
  });
}

kb_result
kb_tone_set_detune_cents(kb_engine* engine, int32_t voice, double cents) {
  if (engine == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  return ToEngine(engine)->tone().SetDetuneCents(voice, cents);
}

kb_result kb_tone_set_level(kb_engine* engine, int32_t voice, double level) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetLevel(voice, level);
  });
}

kb_result kb_tone_decode_instrument(
    const kb_engine* engine,
    const char* directory,
    kb_tone_bank** out
) {
  if (out == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  *out = nullptr;
  if (engine == nullptr || directory == nullptr) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  auto decoded = std::make_unique<kb_tone_bank>();
  const double rate = ToEngine(engine)->sample_rate();
  if (!kitbag::LoadSampleBank(directory, rate, &decoded->bank)) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  *out = decoded.release();
  return KB_OK;
}

kb_result kb_tone_publish_instrument(
    kb_engine* engine,
    int32_t timbre,
    kb_tone_bank* bank
) {
  const std::unique_ptr<kb_tone_bank> owned(bank);
  if (engine == nullptr || owned == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  return ToEngine(engine)->PublishInstrument(
      timbre,
      std::make_unique<kitbag::SampleBank>(std::move(owned->bank))
  );
}

void kb_tone_free_instrument(kb_tone_bank* bank) {
  delete bank;
}

kb_result kb_tone_load_instrument(
    kb_engine* engine,
    int32_t timbre,
    const char* directory
) {
  if (engine == nullptr || !kitbag::tone::IsSampled(timbre)) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  if (ToEngine(engine)->tone().instrument_loaded(timbre)) return KB_OK;
  kb_tone_bank* bank = nullptr;
  const kb_result decoded = kb_tone_decode_instrument(engine, directory, &bank);
  if (decoded != KB_OK) return decoded;
  return kb_tone_publish_instrument(engine, timbre, bank);
}

int32_t kb_tone_instrument_loaded(const kb_engine* engine, int32_t timbre) {
  return static_cast<int32_t>(
      engine != nullptr && ToEngine(engine)->tone().instrument_loaded(timbre)
  );
}

int32_t kb_tone_is_sounding(const kb_engine* engine, int32_t voice) {
  return static_cast<int32_t>(
      engine != nullptr && ToEngine(engine)->tone().is_sounding(voice)
  );
}

int32_t kb_tone_get_note(const kb_engine* engine, int32_t voice) {
  return ReadTone(
      engine,
      [=](const kitbag::Tone* t) { return t->note(voice); },
      KB_TONE_NO_SETTING
  );
}

int32_t kb_tone_get_interval(const kb_engine* engine, int32_t voice) {
  return ReadTone(
      engine,
      [=](const kitbag::Tone* t) { return t->interval(voice); },
      KB_TONE_NO_SETTING
  );
}

int32_t kb_tone_get_voicing(const kb_engine* engine, int32_t voice) {
  return ReadTone(
      engine,
      [=](const kitbag::Tone* t) { return t->voicing(voice); },
      KB_TONE_NO_SETTING
  );
}

int32_t kb_tone_get_timbre(const kb_engine* engine, int32_t voice) {
  return ReadTone(
      engine,
      [=](const kitbag::Tone* t) { return t->timbre(voice); },
      KB_TONE_NO_SETTING
  );
}

double kb_tone_get_level(const kb_engine* engine, int32_t voice) {
  return ReadTone(
      engine,
      [=](const kitbag::Tone* t) { return t->level(voice); },
      0.0
  );
}

}  // extern "C"
