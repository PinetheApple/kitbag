#include "kitbag_api.h"

#include "api/api_engine.h"

using kitbag::ToEngine;

namespace {

template <typename Call>
kb_result WithTone(kb_engine* engine, Call call) {
  if (engine == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  return call(ToEngine(engine)->tone());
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
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetDetuneCents(voice, cents);
  });
}

kb_result kb_tone_set_level(kb_engine* engine, int32_t voice, double level) {
  return WithTone(engine, [=](kitbag::Tone& t) {
    return t.SetLevel(voice, level);
  });
}

int32_t kb_tone_is_sounding(const kb_engine* engine, int32_t voice) {
  return engine != nullptr && ToEngine(engine)->tone().is_sounding(voice) ? 1
                                                                          : 0;
}

}  // extern "C"
