#ifndef KITBAG_COMMANDS_H
#define KITBAG_COMMANDS_H

#include <cstdint>

namespace kitbag {

// Frame arguments are uint64 engine frames carried as doubles, exact up to KB_MAX_EXACT_FRAME.
int32_t commandStart();
void commandStop();
int32_t commandHold();
void commandRelease();
void commandResetHolders();
// One Play along hold at most: a repeat replaces it, and commandPlayAlongEnd closes it too.
int32_t commandPlayAlongHold();
void commandPlayAlongRelease();
int32_t commandMetronomeStart(double anchorFrame);
void commandMetronomeStop();
void commandMetronomePause();
int32_t commandMetronomeSelectSlot(int32_t slot);
int32_t commandMetronomeAnchorExternal(double songPosSec, double atFrame, double bpm);
int32_t commandMetronomeAnchorGrid(double songPosSec, double atFrame, double rate);
int32_t commandStandaloneStartNow();
void commandStandalonePause();
void commandStandaloneStop();
void commandStandaloneSetTempo(double bpm);
double commandStandaloneBpm();
void commandPlayAlongClickStop();
void commandPlayAlongEnd();
int32_t commandRigClickStart(double bpm, int32_t subdivision, double startFrame);
void commandRigClickStop();
bool commandRigClickIsActive();

void commandSetTempo(double bpm);
int32_t commandSetGrid(const double* beatTimesSec, int32_t count, const int32_t* downbeats,
                       int32_t downbeatCount, double anchorFrame);
void commandClearGrid();
int32_t commandSetGridGrouping(const int32_t* sizes, int32_t count);
int32_t commandSetGridRate(int32_t rate);
int32_t commandSetGridDownbeats(const int32_t* downbeats, int32_t count);
void commandFollowMixer(bool enabled);

void commandSetBeats(int32_t beatsPerBar, int32_t denominator);
void commandSetSubdivision(int32_t subdivision);
void commandSetSubdivisionAccents(int32_t subdivision, int32_t slotMask);
void commandSetAccent(int32_t beatIndex, int32_t accent);
void commandSetPoly(bool enabled, int32_t beats);
void commandSetPolyAccent(int32_t beatIndex, int32_t accent);
void commandSetPolyAgainst(int32_t mainBeats);
void commandSetSounds(int32_t normalSound, int32_t accentSound);
void commandPreviewSound(int32_t sound, bool accented);
void commandSetCountIn(int32_t bars, bool distinct, int32_t sound);
void commandSetVolume(double volume);
void commandSetLatencyOffset(double latencyMs);

void commandSetRamp(
    bool enabled,
    double startBpm,
    double targetBpm,
    double stepBpm,
    double interval,
    int32_t unit,
    bool loop);
void commandSetBarMute(bool enabled, int32_t playBars, int32_t muteBars);

int32_t commandLoadTrack(int32_t track, const char* path);
void commandUnloadTrack(int32_t track);
void commandMixerSetGain(int32_t track, double gain);
void commandMixerSetMute(int32_t track, bool muted);
void commandMixerSetSolo(int32_t track, bool soloed);
void commandMixerSetMasterGain(double gain);
double commandMixerMasterGain();
int32_t commandMixerPlay();
void commandMixerPause();
void commandMixerStop();
void commandMixerSeek(double frame);
int32_t commandSongCountIn(double endFrame, double beatFrames, int32_t beatsPerBar,
                           bool startClick);
void commandSongPause();
void commandSongStop();
int32_t commandMixerSetLoop(double startFrame, double endFrame);
int32_t commandMixerClearLoop();
int32_t commandMixerSetRate(double rate);
double commandMixerRate();
int32_t commandMixerSetTrackPitch(double track, double semitones);
int32_t commandMixerTrackPitch(double track);
double commandMixerTrackFrames(double track);
int32_t commandMixdownStart(const char* path);
void commandMixdownCancel();

int32_t commandLoadCustomSound(double slot, const char* path);
void commandClearCustomSound(double slot);
bool commandCustomSoundLoaded(double slot);

// Tuner.
int32_t commandTunerStart();
void commandTunerStop();
int32_t commandTunerSetTuning(int32_t instrument, const int32_t* stringMidis, int32_t count);
int32_t commandTunerSetTargetString(int32_t stringIndex);
int32_t commandTunerSetTargetNote(int32_t midi);
int32_t commandTunerSetChromatic();
int32_t commandTunerSetA4(double a4Hz);
int32_t commandTunerResetNotePresence(double pauseMs);

int32_t commandToneStart(double voice);
int32_t commandTonePlay(double voice, double lengthMs);
int32_t commandToneStop(double voice);
int32_t commandToneSetNote(double voice, double midiNote);
int32_t commandToneSetInterval(double voice, double interval);
int32_t commandToneSetVoicing(double voice, double voicing);
int32_t commandToneSetTimbre(double voice, double timbre);
int32_t commandToneSetFineCents(double voice, double cents);
int32_t commandToneSetLevel(double voice, double level);
int32_t commandToneLoadInstrument(double timbre, const char* directory);

}  // namespace kitbag

#endif  // KITBAG_COMMANDS_H
