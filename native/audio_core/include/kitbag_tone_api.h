#ifndef KITBAG_TONE_API_H
#define KITBAG_TONE_API_H

/* The tone voice, split from kitbag_api.h for length. Each includes the other
 * under its guard, so either order works. */
#include "kitbag_api.h"

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* --- Tone: drone and reference notes ------------------------------------ */
/* Two voices mixed with the metronome, mixer and player. Each sounds its root
 * note raised by a pure interval, alone or as a chord of pure intervals over
 * it, pitched from the A4 kb_tuner_set_a4 sets (440 Hz until set). The drone
 * voice holds the drone; the note voice a trainer's target or a short note.
 * Defaults: KB_TONE_DEFAULT_NOTE, unison, KB_TONE_VOICING_ROOT,
 * KB_TONE_TIMBRE_SINE, KB_TONE_DEFAULT_LEVEL, no fine tune or detune.
 *
 * Each timbre has its own envelope: a linear attack to full level, a decay
 * toward its sustain level, and a linear release. Strings settle a little below
 * full level; every other timbre sustains at it. The drone voice skips the decay
 * and holds full level until stopped.
 * Pad is a lowpassed saw with detuned copies of its overtones; its fundamental
 * is never detuned, so its pitch is as exact as Sine's. Piano, Guitar and
 * Strings play recordings (kb_tone_load_instrument), resampled from the nearest
 * recorded note by the exact ratio from its measured pitch, detune included; a
 * recording's own pitch drifts by a few cents within the note. A held voice
 * that moves past its recording's range crossfades to the nearer one, and a
 * timbre change crossfades from the old sound. A recording decays as the
 * instrument does, then holds its looped tail, so a held Piano or Guitar,
 * drone included, settles to a quiet steady ring rather than silence.
 *
 * Threads: kb_tone_set_detune_cents and kb_tone_is_sounding may be called from
 * any thread, a UI worklet included: detune is a lock-free atomic the callback
 * reads once per block; so may the kb_tone_get_* readbacks. Every other
 * kb_tone_* setter, and kb_tuner_set_a4, must come from one app thread. While
 * the output device runs they are queued to the audio callback and applied at
 * the top of its next block; the queue holds KB_TONE_QUEUE_CALLS calls, and a
 * setter made while it is full changes nothing and returns KB_ERROR_BUSY. While
 * it is stopped they apply before returning, and are never busy. A bad voice
 * or value returns KB_ERROR_INVALID_ARGUMENT and changes nothing.
 * A dead or frozen stream still reads as running until the watchdog recovers
 * it, so setters can return KB_ERROR_BUSY meanwhile.
 * Setters may block on the engine lifecycle lock while the device opens,
 * starts or stops: never call them from the UI thread.
 *
 * kb_tone_start and kb_tone_play set play intent (kitbag_engine_hold_api.h),
 * so call kb_engine_start after them; the device then stays open until the
 * voice has stopped and its release has ended.
 *
 * Nothing steps the waveform: starts ramp in, stops and a note's end ramp out,
 * note and fine-tune changes keep phase, voicing, timbre and level changes
 * ramp, and detune glides at KB_TONE_DETUNE_CENTS_PER_SECOND. A note, interval,
 * voicing or fine-tune change reaching a releasing voice waits for its next
 * start, so it never bends the tail of the last note. */

#define KB_TONE_VOICE_DRONE 0
#define KB_TONE_VOICE_NOTE 1
#define KB_TONE_VOICES 2
#define KB_TONE_DEFAULT_NOTE 57
#define KB_TONE_DEFAULT_LEVEL 0.5
#define KB_TONE_QUEUE_CALLS 63

typedef enum kb_tone_voicing {
  KB_TONE_VOICING_ROOT = 0,
  KB_TONE_VOICING_ROOT_FIFTH = 1,
  KB_TONE_VOICING_MAJOR = 2,
  KB_TONE_VOICING_MINOR = 3,
  KB_TONE_VOICING_DIMINISHED = 4,
} kb_tone_voicing;
#define KB_TONE_VOICINGS 5

typedef enum kb_tone_timbre {
  KB_TONE_TIMBRE_SINE = 0,
  KB_TONE_TIMBRE_SOFT = 1,
  KB_TONE_TIMBRE_REED = 2,
  KB_TONE_TIMBRE_ORGAN = 3,
  KB_TONE_TIMBRE_PIANO = 4,
  KB_TONE_TIMBRE_PAD = 5,
  KB_TONE_TIMBRE_GUITAR = 6,
  KB_TONE_TIMBRE_STRINGS = 7,
} kb_tone_timbre;
#define KB_TONE_TIMBRES 8
/* Per-timbre tables, indexed by kb_tone_timbre; the TS constants generator
 * reads each define as one line.
 * NAMES: display names.
 * SAMPLED: 1 for a timbre that plays recordings once kb_tone_load_instrument
 * has loaded them, 0 for one that is synthesised.
 * ASSETS: the folder, under the shipped instruments directory, holding a
 * sampled timbre's recordings; "" for one that is synthesised.
 * HOLDS_QUIETLY: 1 for a timbre whose held note, drone included, decays to a
 * quiet steady ring; 0 for one that holds its level.
 * SUCCESSORS: the timbre a stored setting maps to, itself unless the timbre is
 * kept only for compatibility (Soft, Reed, Organ).
 * PICKER_TIMBRES: the timbres an instrument choice offers, in order. */
/* clang-format off */
#define KB_TONE_TIMBRE_NAMES {"Sine", "Soft", "Reed", "Organ", "Piano", "Pad", "Guitar", "Strings"}
#define KB_TONE_TIMBRE_SAMPLED {0, 0, 0, 0, 1, 0, 1, 1}
#define KB_TONE_TIMBRE_ASSETS {"", "", "", "", "piano", "", "guitar", "strings"}
#define KB_TONE_TIMBRE_HOLDS_QUIETLY {0, 0, 0, 0, 1, 0, 1, 0}
#define KB_TONE_TIMBRE_SUCCESSORS {KB_TONE_TIMBRE_SINE, KB_TONE_TIMBRE_PAD, KB_TONE_TIMBRE_STRINGS, KB_TONE_TIMBRE_PAD, KB_TONE_TIMBRE_PIANO, KB_TONE_TIMBRE_PAD, KB_TONE_TIMBRE_GUITAR, KB_TONE_TIMBRE_STRINGS}
#define KB_TONE_PICKER_TIMBRES {KB_TONE_TIMBRE_PIANO, KB_TONE_TIMBRE_PAD, KB_TONE_TIMBRE_GUITAR, KB_TONE_TIMBRE_STRINGS, KB_TONE_TIMBRE_SINE}
/* clang-format on */

/* Pure intervals by semitone, unison to octave: interval i sounds
 * NUMERATORS[i] / DENOMINATORS[i] times the root. */
#define KB_TONE_INTERVALS 13
#define KB_TONE_INTERVAL_NUMERATORS {1, 16, 9, 6, 5, 4, 45, 3, 8, 5, 16, 15, 2}
#define KB_TONE_INTERVAL_DENOMINATORS {1, 15, 8, 5, 4, 3, 32, 2, 5, 3, 9, 8, 1}

/* Fine tune spans [-KB_TONE_MAX_CENTS, KB_TONE_MAX_CENTS]; detune spans
 * [-KB_TONE_MAX_DETUNE_CENTS, KB_TONE_MAX_DETUNE_CENTS]. */
#define KB_TONE_MAX_CENTS 50
#define KB_TONE_MAX_DETUNE_CENTS 100
#define KB_TONE_DETUNE_CENTS_PER_SECOND 1000
#define KB_TONE_MAX_NOTE_MS 10000

/* Sounds until kb_tone_stop. On a sounding voice it only cancels a pending
 * end, so it never retriggers. */
KB_EXPORT kb_result kb_tone_start(kb_engine* engine, int32_t voice);
/* Sounds for length_ms in (0, KB_TONE_MAX_NOTE_MS], then releases; the attack
 * falls inside length_ms, the release after it. On a voice still sounding or
 * releasing it re-articulates: a short fade to silence, then a fresh attack. */
KB_EXPORT kb_result
kb_tone_play(kb_engine* engine, int32_t voice, double length_ms);
/* Releases the voice; the device may stop once the release has ended. */
KB_EXPORT kb_result kb_tone_stop(kb_engine* engine, int32_t voice);
/* Root as a MIDI note, [0, 127]. Partials above Nyquist are left out. */
KB_EXPORT kb_result
kb_tone_set_note(kb_engine* engine, int32_t voice, int32_t midi_note);
/* Raises the root by a pure interval, [0, KB_TONE_INTERVALS). */
KB_EXPORT kb_result
kb_tone_set_interval(kb_engine* engine, int32_t voice, int32_t interval);
/* A kb_tone_voicing over the (raised) root. */
KB_EXPORT kb_result
kb_tone_set_voicing(kb_engine* engine, int32_t voice, int32_t voicing);
/* A kb_tone_timbre; KB_TONE_TIMBRE_NAMES holds the display names. */
KB_EXPORT kb_result
kb_tone_set_timbre(kb_engine* engine, int32_t voice, int32_t timbre);
/* The user's fine tune in cents, applied at once. */
KB_EXPORT kb_result
kb_tone_set_fine_cents(kb_engine* engine, int32_t voice, double cents);
/* A trainer's detune in cents, added to the fine tune; glides there. The one
 * setter safe from any thread; it never returns KB_ERROR_BUSY. */
KB_EXPORT kb_result
kb_tone_set_detune_cents(kb_engine* engine, int32_t voice, double cents);
/* Linear level, clamped to [0, 1]; the voice's chord never peaks above it. */
KB_EXPORT kb_result
kb_tone_set_level(kb_engine* engine, int32_t voice, double level);
/* Recordings decoded by kb_tone_decode_instrument, owned by the caller until
 * passed to kb_tone_publish_instrument or kb_tone_free_instrument. */
typedef struct kb_tone_bank kb_tone_bank;
/* Decodes directory (its instrument.txt and the FLAC files it lists) into
 * memory on the calling app thread. Takes no engine lock, so other engine calls
 * proceed during the decode; any thread, concurrently with any call except
 * kb_engine_destroy of the same engine.
 * *out is NULL unless KB_OK. KB_ERROR_INVALID_ARGUMENT for a null argument or a
 * directory that is missing, malformed or undecodable. */
KB_EXPORT kb_result kb_tone_decode_instrument(
    const kb_engine* engine,
    const char* directory,
    kb_tone_bank** out
);
/* Makes bank the recordings of KB_TONE_TIMBRE_PIANO, _GUITAR or _STRINGS, and
 * takes ownership of bank whatever it returns. Serialised with engine start and
 * stop; never waits on a decode. Until published the timbre sounds a sustained
 * additive placeholder. Publishes once: if the timbre already has recordings it
 * returns KB_OK, frees bank and changes nothing. KB_ERROR_INVALID_ARGUMENT for
 * a null engine or bank, or another timbre. */
KB_EXPORT kb_result kb_tone_publish_instrument(
    kb_engine* engine,
    int32_t timbre,
    kb_tone_bank* bank
);
/* Frees a bank that will not be published; NULL is a no-op. */
KB_EXPORT void kb_tone_free_instrument(kb_tone_bank* bank);
/* kb_tone_decode_instrument then kb_tone_publish_instrument; returns KB_OK
 * without decoding if the timbre already has recordings, and
 * KB_ERROR_INVALID_ARGUMENT for a timbre that has none to load. */
KB_EXPORT kb_result kb_tone_load_instrument(
    kb_engine* engine,
    int32_t timbre,
    const char* directory
);
/* 1 once the timbre has recordings published. */
KB_EXPORT int32_t
kb_tone_instrument_loaded(const kb_engine* engine, int32_t timbre);
/* 1 while the voice is audible, release included. Lags up to a block. */
KB_EXPORT int32_t kb_tone_is_sounding(const kb_engine* engine, int32_t voice);

/* The voice's last applied setting (lags a queued setter by up to a block);
 * KB_TONE_NO_SETTING, or 0 for the level, for a null engine or bad voice. */
#define KB_TONE_NO_SETTING (-1)
KB_EXPORT int32_t kb_tone_get_note(const kb_engine* engine, int32_t voice);
KB_EXPORT int32_t kb_tone_get_interval(const kb_engine* engine, int32_t voice);
KB_EXPORT int32_t kb_tone_get_voicing(const kb_engine* engine, int32_t voice);
KB_EXPORT int32_t kb_tone_get_timbre(const kb_engine* engine, int32_t voice);
KB_EXPORT double kb_tone_get_level(const kb_engine* engine, int32_t voice);

#ifdef __cplusplus
}
#endif

#endif /* KITBAG_TONE_API_H */
