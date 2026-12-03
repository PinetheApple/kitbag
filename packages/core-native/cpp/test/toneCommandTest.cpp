#include <chrono>
#include <cstdint>
#include <cstdio>
#include <future>
#include <limits>
#include <memory>
#include <string>
#include <thread>

#include "KitbagCommands.h"
#include "KitbagEngine.h"
#include "kitbag_api.h"

namespace {

char engineStorage;
char bankStorage;
const std::thread::id mainThread = std::this_thread::get_id();
int failures = 0;
kb_result decodeResult = KB_OK;
bool loadedAlready = false;
bool lockFreeInDecode = false;
bool lockHeldInPublish = false;
constexpr auto kLockProbe = std::chrono::milliseconds(200);
std::string calls;
kb_result queueResult = KB_OK;
kb_result startResult = KB_OK;

constexpr double kNaN = std::numeric_limits<double>::quiet_NaN();
constexpr double kInfinity = std::numeric_limits<double>::infinity();
constexpr double kHalfVoice = 0.5;
constexpr double kVoice = KB_TONE_VOICE_NOTE;
constexpr double kNoteMs = 750.0;
constexpr double kMidi = 62.0;
constexpr double kFifth = 7.0;
constexpr double kCents = -12.5;
constexpr double kLevel = 0.25;
constexpr double kPiano = KB_TONE_TIMBRE_PIANO;
constexpr double kSine = KB_TONE_TIMBRE_SINE;
constexpr double kPad = KB_TONE_TIMBRE_PAD;
constexpr double kTimbreCount = KB_TONE_TIMBRES;
constexpr const char* kInstrumentDir = "/cache/instruments/piano";

void record(const char* name, int32_t voice) {
  if (std::this_thread::get_id() != mainThread) return;
  calls += std::string(name) + (voice == KB_TONE_VOICE_NOTE ? " " : "-wrong-voice ");
}

template <typename Command>
void expect(const char* what, Command command, int32_t want, const std::string& wantCalls) {
  calls.clear();
  const int32_t got = command();
  if (got != want || calls != wantCalls) {
    std::fprintf(stderr, "%s: %d, calls '%s'\n", what, got, calls.c_str());
    ++failures;
  }
}

void expectSoundsThenStartsDevice() {
  expect("start", [] { return kitbag::commandToneStart(kVoice); }, KB_OK, "tone-start device ");
  expect("play", [] { return kitbag::commandTonePlay(kVoice, kNoteMs); }, KB_OK,
         "tone-play device ");
}

void expectRefusedDeviceStopsTheVoice() {
  startResult = KB_ERROR_DEVICE_START_FAILED;
  expect("refused start", [] { return kitbag::commandToneStart(kVoice); },
         KB_ERROR_DEVICE_START_FAILED, "tone-start device tone-stop ");
  expect("refused play", [] { return kitbag::commandTonePlay(kVoice, kNoteMs); },
         KB_ERROR_DEVICE_START_FAILED, "tone-play device tone-stop ");
  startResult = KB_OK;
}

void expectBusyQueueLeavesTheDevice() {
  queueResult = KB_ERROR_BUSY;
  expect("busy start", [] { return kitbag::commandToneStart(kVoice); }, KB_ERROR_BUSY,
         "tone-start ");
  expect("busy note", [] { return kitbag::commandToneSetNote(kVoice, kMidi); }, KB_ERROR_BUSY,
         "note ");
  queueResult = KB_OK;
}

void expectSettersPassThrough() {
  expect("stop", [] { return kitbag::commandToneStop(kVoice); }, KB_OK, "tone-stop ");
  expect("note", [] { return kitbag::commandToneSetNote(kVoice, kMidi); }, KB_OK, "note ");
  expect("interval", [] { return kitbag::commandToneSetInterval(kVoice, kFifth); }, KB_OK,
         "interval ");
  expect("voicing",
         [] { return kitbag::commandToneSetVoicing(kVoice, KB_TONE_VOICING_MINOR); }, KB_OK,
         "voicing ");
  expect("timbre", [] { return kitbag::commandToneSetTimbre(kVoice, KB_TONE_TIMBRE_REED); },
         KB_OK, "timbre ");
  expect("fine", [] { return kitbag::commandToneSetFineCents(kVoice, kCents); }, KB_OK, "fine ");
  expect("level", [] { return kitbag::commandToneSetLevel(kVoice, kLevel); }, KB_OK, "level ");
}

kb_tone_bank* bankHandle() { return reinterpret_cast<kb_tone_bank*>(&bankStorage); }

bool commandLockFree() {
  auto done = std::make_shared<std::promise<void>>();
  auto ready = done->get_future();
  std::thread([done] {
    kitbag::commandToneStop(kVoice);
    done->set_value();
  }).detach();
  return ready.wait_for(kLockProbe) == std::future_status::ready;
}

void failLoad(const char* what, int32_t got) {
  std::fprintf(stderr, "%s: %d, calls '%s'\n", what, got, calls.c_str());
  ++failures;
}

void expectLoadDecodesOffTheLockAndPublishesUnderIt() {
  calls.clear();
  int32_t got = kitbag::commandToneLoadInstrument(kPiano, kInstrumentDir);
  if (got != KB_OK || calls != "decode publish ") failLoad("load", got);
  if (!lockFreeInDecode) failLoad("decode ran under the command lock", got);
  if (!lockHeldInPublish) failLoad("publish ran outside the command lock", got);
  decodeResult = KB_ERROR_INVALID_ARGUMENT;
  calls.clear();
  got = kitbag::commandToneLoadInstrument(kPiano, kInstrumentDir);
  if (got != KB_ERROR_INVALID_ARGUMENT || calls != "decode ") failLoad("failed decode", got);
  decodeResult = KB_OK;
  loadedAlready = true;
  calls.clear();
  got = kitbag::commandToneLoadInstrument(kPiano, kInstrumentDir);
  if (got != KB_OK || !calls.empty()) failLoad("already loaded", got);
  loadedAlready = false;
  for (const double bad : {kNaN, kInfinity, kHalfVoice}) {
    calls.clear();
    got = kitbag::commandToneLoadInstrument(bad, kInstrumentDir);
    if (got != KB_ERROR_INVALID_ARGUMENT || !calls.empty()) failLoad("bad timbre load", got);
  }
  for (const double synthesised : {kSine, kPad, kTimbreCount}) {
    calls.clear();
    got = kitbag::commandToneLoadInstrument(synthesised, kInstrumentDir);
    if (got != KB_ERROR_INVALID_ARGUMENT || !calls.empty()) failLoad("unsampled timbre load", got);
  }
  calls.clear();
  got = kitbag::commandToneLoadInstrument(kPiano, nullptr);
  if (got != KB_ERROR_INVALID_ARGUMENT || !calls.empty()) failLoad("null directory load", got);
}

void expectCorruptingArgumentsRefused() {
  for (const double bad : {kNaN, kInfinity, kHalfVoice}) {
    expect("bad voice start", [bad] { return kitbag::commandToneStart(bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
    expect("bad voice stop", [bad] { return kitbag::commandToneStop(bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
    expect("bad note", [bad] { return kitbag::commandToneSetNote(kVoice, bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
  }
  for (const double bad : {kNaN, kInfinity}) {
    expect("bad length", [bad] { return kitbag::commandTonePlay(kVoice, bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
    expect("bad cents", [bad] { return kitbag::commandToneSetFineCents(kVoice, bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
    expect("bad level", [bad] { return kitbag::commandToneSetLevel(kVoice, bad); },
           KB_ERROR_INVALID_ARGUMENT, "");
  }
}

}  // namespace

namespace kitbag {
kb_engine* kitbagEngine() { return reinterpret_cast<kb_engine*>(&engineStorage); }
}  // namespace kitbag

extern "C" kb_result kb_engine_start(kb_engine*) {
  calls += "device ";
  return startResult;
}
extern "C" kb_result kb_tone_start(kb_engine*, int32_t voice) {
  record("tone-start", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_play(kb_engine*, int32_t voice, double length_ms) {
  record(length_ms == kNoteMs ? "tone-play" : "tone-play-wrong-length", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_stop(kb_engine*, int32_t voice) {
  record("tone-stop", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_note(kb_engine*, int32_t voice, int32_t note) {
  record(note == kMidi ? "note" : "wrong-note", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_interval(kb_engine*, int32_t voice, int32_t interval) {
  record(interval == kFifth ? "interval" : "wrong-interval", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_voicing(kb_engine*, int32_t voice, int32_t voicing) {
  record(voicing == KB_TONE_VOICING_MINOR ? "voicing" : "wrong-voicing", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_timbre(kb_engine*, int32_t voice, int32_t timbre) {
  record(timbre == KB_TONE_TIMBRE_REED ? "timbre" : "wrong-timbre", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_fine_cents(kb_engine*, int32_t voice, double cents) {
  record(cents == kCents ? "fine" : "wrong-fine", voice);
  return queueResult;
}
extern "C" kb_result kb_tone_set_level(kb_engine*, int32_t voice, double level) {
  record(level == kLevel ? "level" : "wrong-level", voice);
  return queueResult;
}

extern "C" int32_t kb_tone_instrument_loaded(const kb_engine*, int32_t) {
  return loadedAlready ? 1 : 0;
}
extern "C" kb_result kb_tone_decode_instrument(const kb_engine*, const char* directory,
                                               kb_tone_bank** out) {
  calls += std::string(directory) == kInstrumentDir ? "decode " : "wrong-decode ";
  lockFreeInDecode = commandLockFree();
  *out = decodeResult == KB_OK ? bankHandle() : nullptr;
  return decodeResult;
}
extern "C" kb_result kb_tone_publish_instrument(kb_engine*, int32_t timbre, kb_tone_bank* bank) {
  const bool right = timbre == KB_TONE_TIMBRE_PIANO && bank == bankHandle();
  calls += right ? "publish " : "wrong-publish ";
  lockHeldInPublish = !commandLockFree();
  return KB_OK;
}

int main() {
  expectSoundsThenStartsDevice();
  expectRefusedDeviceStopsTheVoice();
  expectBusyQueueLeavesTheDevice();
  expectSettersPassThrough();
  expectCorruptingArgumentsRefused();
  expectLoadDecodesOffTheLockAndPublishesUnderIt();
  return failures == 0 ? 0 : 1;
}
