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
 * Defaults: MIDI 57 (A3), unison, KB_TONE_VOICING_ROOT, KB_TONE_TIMBRE_SINE,
 * level 0.5, no fine tune or detune.
 *
 * Threads: every kb_tone_* setter, and kb_tuner_set_a4, from one app thread;
 * kb_tone_is_sounding from any. Setters are queued to the audio callback and
 * applied at the top of its next block. The queue holds 63 calls; a setter
 * made while it is full changes nothing and returns KB_ERROR_BUSY. A bad voice
 * or value returns KB_ERROR_INVALID_ARGUMENT and changes nothing.
 *
 * kb_tone_start and kb_tone_play set play intent (kitbag_engine_hold_api.h),
 * so call kb_engine_start after them; the device then stays open until the
 * voice has stopped and its release has ended.
 *
 * Nothing steps the waveform: starts ramp in, stops and a note's end ramp out,
 * note and fine-tune changes keep phase, voicing, timbre and level changes
 * ramp, and detune glides at KB_TONE_DETUNE_CENTS_PER_SECOND. */

#define KB_TONE_VOICE_DRONE 0
#define KB_TONE_VOICE_NOTE 1
#define KB_TONE_VOICES 2

typedef enum kb_tone_voicing {
  KB_TONE_VOICING_ROOT = 0,
  KB_TONE_VOICING_ROOT_FIFTH = 1,
  KB_TONE_VOICING_MAJOR = 2,
  KB_TONE_VOICING_MINOR = 3,
} kb_tone_voicing;
#define KB_TONE_VOICINGS 4

typedef enum kb_tone_timbre {
  KB_TONE_TIMBRE_SINE = 0,
  KB_TONE_TIMBRE_SOFT = 1,
  KB_TONE_TIMBRE_REED = 2,
  KB_TONE_TIMBRE_ORGAN = 3,
} kb_tone_timbre;
#define KB_TONE_TIMBRES 4
#define KB_TONE_TIMBRE_NAMES {"Sine", "Soft", "Reed", "Organ"}

/* Pure intervals by semitone, unison to octave: interval i sounds
 * NUMERATORS[i] / DENOMINATORS[i] times the root. Chords use the same table:
 * major is intervals 0, 4, 7; minor 0, 3, 7; root and fifth 0, 7. */
#define KB_TONE_INTERVALS 13
#define KB_TONE_INTERVAL_NUMERATORS {1, 16, 9, 6, 5, 4, 45, 3, 8, 5, 16, 15, 2}
#define KB_TONE_INTERVAL_DENOMINATORS {1, 15, 8, 5, 4, 3, 32, 2, 5, 3, 9, 8, 1}

/* Fine tune and detune each span [-KB_TONE_MAX_CENTS, KB_TONE_MAX_CENTS]. */
#define KB_TONE_MAX_CENTS 50
#define KB_TONE_DETUNE_CENTS_PER_SECOND 1000
#define KB_TONE_MAX_NOTE_MS 10000

/* Sounds until kb_tone_stop. On a sounding voice it only cancels a pending
 * end, so it never retriggers. */
KB_EXPORT kb_result kb_tone_start(kb_engine* engine, int32_t voice);
/* Sounds for length_ms in (0, KB_TONE_MAX_NOTE_MS], then releases; the attack
 * falls inside length_ms, the release after it. */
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
/* A trainer's detune in cents, added to the fine tune; glides there. */
KB_EXPORT kb_result
kb_tone_set_detune_cents(kb_engine* engine, int32_t voice, double cents);
/* Linear level, clamped to [0, 1]; the voice's chord never peaks above it. */
KB_EXPORT kb_result
kb_tone_set_level(kb_engine* engine, int32_t voice, double level);
/* 1 while the voice is audible, release included. Lags up to a block. */
KB_EXPORT int32_t kb_tone_is_sounding(const kb_engine* engine, int32_t voice);

#ifdef __cplusplus
}
#endif

#endif /* KITBAG_TONE_API_H */
