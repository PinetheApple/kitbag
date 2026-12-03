#ifdef __ANDROID__

#include <jni.h>
#include <jsi/jsi.h>

#include <cstdint>
#include <vector>

#include "KitbagCommands.h"
#include "KitbagEngine.h"
#include "KitbagJniUtf.h"
#include "analysis/sidecar_path.h"
#include "kitbag_api.h"

#ifdef KITBAG_TOOL_DOWNLOADS
#include "KitbagToolEval.h"
#endif

using facebook::jsi::Runtime;
using kitbag::JniUtf;

namespace {

void ThrowNoArgs(JNIEnv* env, const char* className) {
  jclass cls = env->FindClass(className);
  if (cls == nullptr) return;
  jmethodID ctor = env->GetMethodID(cls, "<init>", "()V");
  if (ctor == nullptr) return;
  auto* error = static_cast<jthrowable>(env->NewObject(cls, ctor));
  if (error != nullptr) env->Throw(error);
}

}  // namespace

extern "C" {


JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeInstall(JNIEnv*, jobject, jlong runtimePtr) {
  auto* rt = reinterpret_cast<Runtime*>(runtimePtr);
  if (rt == nullptr) return;
  kitbag::kitbagInstall(*rt);
#ifdef KITBAG_TOOL_DOWNLOADS
  kitbag::InstallToolEval(*rt);
#endif
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeStart(JNIEnv*, jobject) {
  return static_cast<jint>(kitbag::commandStart());
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeStop(JNIEnv*, jobject) {
  kitbag::commandStop();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeHold(JNIEnv*, jobject) {
  return static_cast<jint>(kitbag::commandHold());
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeRelease(JNIEnv*, jobject) {
  kitbag::commandRelease();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativePlayAlongHold(JNIEnv*, jobject) {
  return static_cast<jint>(kitbag::commandPlayAlongHold());
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativePlayAlongRelease(JNIEnv*, jobject) {
  kitbag::commandPlayAlongRelease();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeOutputDeviceId(JNIEnv*, jobject) {
  return kb_engine_output_device_id(kitbag::kitbagEngine());
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMetronomeStart(JNIEnv*, jobject, jdouble anchorFrame) {
  return static_cast<jint>(kitbag::commandMetronomeStart(anchorFrame));
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMetronomeStop(JNIEnv*, jobject) {
  kitbag::commandMetronomeStop();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeRigClickStart(JNIEnv*, jobject, jdouble bpm, jint subdivision, jdouble startFrame) {
  return static_cast<jint>(kitbag::commandRigClickStart(bpm, subdivision, startFrame));
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeRigClickStop(JNIEnv*, jobject) {
  kitbag::commandRigClickStop();
}

JNIEXPORT jboolean JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeRigClickIsActive(JNIEnv*, jobject) {
  return kitbag::commandRigClickIsActive() ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMetronomePause(JNIEnv*, jobject) {
  kitbag::commandMetronomePause();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetTempo(JNIEnv*, jobject, jdouble bpm) {
  kitbag::commandSetTempo(bpm);
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetGrid(JNIEnv* env, jobject, jdoubleArray beatTimesSec, jintArray downbeatIndices, jdouble anchorFrame) {
  if (beatTimesSec == nullptr || downbeatIndices == nullptr) {
    return static_cast<jint>(kitbag::commandSetGrid(nullptr, 0, nullptr, 0, anchorFrame));
  }
  const jsize count = env->GetArrayLength(beatTimesSec);
  const jsize downbeatCount = env->GetArrayLength(downbeatIndices);
  jdouble* elems = env->GetDoubleArrayElements(beatTimesSec, nullptr);
  jint* downbeats = env->GetIntArrayElements(downbeatIndices, nullptr);
  const int32_t result = kitbag::commandSetGrid(elems, static_cast<int32_t>(count), downbeats,
                                                static_cast<int32_t>(downbeatCount), anchorFrame);
  env->ReleaseIntArrayElements(downbeatIndices, downbeats, JNI_ABORT);
  env->ReleaseDoubleArrayElements(beatTimesSec, elems, JNI_ABORT);
  return static_cast<jint>(result);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetSounds(JNIEnv*, jobject, jint normalSound, jint accentSound) {
  kitbag::commandSetSounds(normalSound, accentSound);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativePreviewSound(JNIEnv*, jobject, jint sound, jboolean accented) {
  kitbag::commandPreviewSound(sound, accented == JNI_TRUE);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetCountIn(JNIEnv*, jobject, jint bars, jboolean distinct, jint sound) {
  kitbag::commandSetCountIn(bars, distinct == JNI_TRUE, sound);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetVolume(JNIEnv*, jobject, jdouble volume) {
  kitbag::commandSetVolume(volume);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetLatencyOffset(JNIEnv*, jobject, jdouble latencyMs) {
  kitbag::commandSetLatencyOffset(latencyMs);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetRamp(JNIEnv*, jobject, jboolean enabled, jdouble startBpm, jdouble targetBpm, jdouble stepBpm, jdouble interval, jint unit, jboolean loop) {
  kitbag::commandSetRamp(enabled == JNI_TRUE, startBpm, targetBpm, stepBpm, interval, unit, loop == JNI_TRUE);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSetBarMute(JNIEnv*, jobject, jboolean enabled, jint playBars, jint muteBars) {
  kitbag::commandSetBarMute(enabled == JNI_TRUE, playBars, muteBars);
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeLoadTrack(JNIEnv* env, jobject, jint track, jstring path) {
  const JniUtf utf(env, path);
  if (utf.get() == nullptr) return static_cast<jint>(KB_ERROR_INVALID_ARGUMENT);
  return static_cast<jint>(kitbag::commandLoadTrack(track, utf.get()));
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeUnloadTrack(JNIEnv*, jobject, jint track) {
  kitbag::commandUnloadTrack(track);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetGain(JNIEnv*, jobject, jint track, jdouble gain) {
  kitbag::commandMixerSetGain(track, gain);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetMute(JNIEnv*, jobject, jint track, jboolean muted) {
  kitbag::commandMixerSetMute(track, muted == JNI_TRUE);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetSolo(JNIEnv*, jobject, jint track, jboolean soloed) {
  kitbag::commandMixerSetSolo(track, soloed == JNI_TRUE);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetMasterGain(JNIEnv*, jobject, jdouble gain) {
  kitbag::commandMixerSetMasterGain(gain);
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerMasterGain(JNIEnv*, jobject) {
  return kitbag::commandMixerMasterGain();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerPlay(JNIEnv*, jobject) {
  return static_cast<jint>(kitbag::commandMixerPlay());
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSongCountIn(JNIEnv*, jobject, jdouble endFrame, jdouble beatFrames, jint beatsPerBar, jboolean startClick) {
  return static_cast<jint>(kitbag::commandSongCountIn(endFrame, beatFrames, beatsPerBar, startClick == JNI_TRUE));
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSongPause(JNIEnv*, jobject) {
  kitbag::commandSongPause();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeSongStop(JNIEnv*, jobject) {
  kitbag::commandSongStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerPause(JNIEnv*, jobject) {
  kitbag::commandMixerPause();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerStop(JNIEnv*, jobject) {
  kitbag::commandMixerStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSeek(JNIEnv*, jobject, jdouble frame) {
  kitbag::commandMixerSeek(frame);
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetLoop(JNIEnv*, jobject, jdouble startFrame, jdouble endFrame) {
  return static_cast<jint>(kitbag::commandMixerSetLoop(startFrame, endFrame));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerClearLoop(JNIEnv*, jobject) {
  return static_cast<jint>(kitbag::commandMixerClearLoop());
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetRate(JNIEnv*, jobject, jdouble rate) {
  return static_cast<jint>(kitbag::commandMixerSetRate(rate));
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerRate(JNIEnv*, jobject) {
  return kitbag::commandMixerRate();
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerSetTrackPitch(JNIEnv*, jobject, jdouble track, jdouble semitones) {
  return static_cast<jint>(kitbag::commandMixerSetTrackPitch(track, semitones));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerTrackPitch(JNIEnv*, jobject, jdouble track) {
  return static_cast<jint>(kitbag::commandMixerTrackPitch(track));
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeMixerTrackFrames(JNIEnv*, jobject, jdouble track) {
  return kitbag::commandMixerTrackFrames(track);
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeClearGrid(JNIEnv*, jobject) {
  kitbag::commandClearGrid();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeFollowMixer(JNIEnv*, jobject, jboolean enabled) {
  kitbag::commandFollowMixer(enabled == JNI_TRUE);
}

// Must not need the JS thread (SPEC §5.8): the service calls these directly.
JNIEXPORT jboolean JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeStart(JNIEnv*, jobject) {
  return kitbag::commandStandaloneStartNow() == KB_OK ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativePause(JNIEnv*, jobject) {
  kitbag::commandStandalonePause();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeStop(JNIEnv*, jobject) {
  kitbag::commandStandaloneStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativePlayAlongClickStop(JNIEnv*, jobject) {
  kitbag::commandPlayAlongClickStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativePlayAlongEnd(JNIEnv*, jobject) {
  kitbag::commandPlayAlongEnd();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeSetTempo(JNIEnv*, jobject, jdouble bpm) {
  kitbag::commandStandaloneSetTempo(bpm);
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeCurrentBpm(JNIEnv*, jobject) {
  return kitbag::commandStandaloneBpm();
}

JNIEXPORT jboolean JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerPlay(JNIEnv*, jobject) {
  return kitbag::commandMixerPlay() == KB_OK ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerPause(JNIEnv*, jobject) {
  kitbag::commandMixerPause();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerStop(JNIEnv*, jobject) {
  kitbag::commandMixerStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeSongStop(JNIEnv*, jobject) {
  kitbag::commandSongStop();
}

JNIEXPORT void JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerSeek(JNIEnv*, jobject, jdouble frame) {
  kitbag::commandMixerSeek(frame);
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerPosition(JNIEnv*, jobject) {
  return static_cast<jdouble>(kb_mixer_position(kitbag::kitbagEngine()));
}

JNIEXPORT jboolean JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerPlaying(JNIEnv*, jobject) {
  return kb_mixer_is_playing(kitbag::kitbagEngine()) != 0 ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jlong JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeEndCount(JNIEnv*, jobject) {
  return static_cast<jlong>(kb_mixer_end_count(kitbag::kitbagEngine()));
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeSampleRate(JNIEnv*, jobject) {
  return static_cast<jdouble>(kb_engine_sample_rate(kitbag::kitbagEngine()));
}

JNIEXPORT jdouble JNICALL
Java_com_kitbag_corenative_EngineTransport_nativeMixerRate(JNIEnv*, jobject) {
  return kitbag::commandMixerRate();
}

JNIEXPORT jobject JNICALL
Java_com_kitbag_corenative_library_SongAnalyzer_nativeAnalyzeSong(JNIEnv* env, jobject,
                                                                 jstring path,
                                                                 jstring waveformDir) {
  const JniUtf pathUtf(env, path);
  const JniUtf dirUtf(env, waveformDir);
  if (pathUtf.get() == nullptr || dirUtf.get() == nullptr) return nullptr;

  std::vector<float> beats(KB_MAX_GRID_BEATS);
  std::vector<int32_t> downbeats(KB_MAX_GRID_BEATS);
  float bpm = 0.0F;
  int32_t beatCount = 0;
  int32_t downbeatCount = 0;
  double durationSec = 0.0;
  kb_tempo_fit tempo{};
  const kb_result result = kb_analyze_song_with_tempo(
      pathUtf.get(), &bpm, beats.data(), KB_MAX_GRID_BEATS, &beatCount, downbeats.data(),
      &downbeatCount, &durationSec, dirUtf.get(), &tempo);
  if (result == KB_ERROR_INVALID_ARGUMENT) {
    ThrowNoArgs(env, "com/kitbag/corenative/library/UnsupportedAudioException");
    return nullptr;
  }
  if (result != KB_OK) {
    jclass coreError = env->FindClass("com/kitbag/corenative/library/AnalysisCoreException");
    if (coreError == nullptr) return nullptr;
    jmethodID ctor = env->GetMethodID(coreError, "<init>", "(I)V");
    if (ctor == nullptr) return nullptr;
    auto* error = static_cast<jthrowable>(env->NewObject(coreError, ctor, static_cast<jint>(result)));
    if (error != nullptr) env->Throw(error);
    return nullptr;
  }

  jfloatArray beatsOut = env->NewFloatArray(beatCount);
  jintArray downbeatsOut = env->NewIntArray(downbeatCount);
  if (beatsOut == nullptr || downbeatsOut == nullptr) return nullptr;
  env->SetFloatArrayRegion(beatsOut, 0, beatCount, beats.data());
  env->SetIntArrayRegion(downbeatsOut, 0, downbeatCount, downbeats.data());

  jclass analysisClass = env->FindClass("com/kitbag/corenative/library/NativeSongAnalysis");
  if (analysisClass == nullptr) return nullptr;
  jmethodID ctor = env->GetMethodID(analysisClass, "<init>", "(F[F[IDIZFDI)V");
  if (ctor == nullptr) return nullptr;
  return env->NewObject(analysisClass, ctor, static_cast<jfloat>(bpm), beatsOut, downbeatsOut,
                        static_cast<jdouble>(durationSec),
                        static_cast<jint>(KB_BEAT_ANALYSIS_VERSION),
                        tempo.result == KB_OK ? JNI_TRUE : JNI_FALSE,
                        static_cast<jfloat>(tempo.bpm), static_cast<jdouble>(tempo.anchor_sec),
                        static_cast<jint>(tempo.beats_per_bar));
}

JNIEXPORT jstring JNICALL
Java_com_kitbag_corenative_library_SongAnalyzer_nativeWaveformPath(JNIEnv* env, jobject,
                                                                  jstring waveformDir,
                                                                  jstring songPath) {
  const JniUtf dirUtf(env, waveformDir);
  const JniUtf songUtf(env, songPath);
  if (dirUtf.get() == nullptr || songUtf.get() == nullptr) return nullptr;
  return env->NewStringUTF(kitbag::SidecarPath(dirUtf.get(), songUtf.get()).c_str());
}

JNIEXPORT jboolean JNICALL
Java_com_kitbag_corenative_library_SongAnalyzer_nativeIsWaveformSidecar(JNIEnv* env, jobject,
                                                                       jstring path) {
  const JniUtf pathUtf(env, path);
  return pathUtf.get() != nullptr && kitbag::IsSidecarPath(pathUtf.get()) ? JNI_TRUE : JNI_FALSE;
}

}  // extern "C"

#endif  // __ANDROID__
