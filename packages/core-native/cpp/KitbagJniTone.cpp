#ifdef __ANDROID__

#include <jni.h>

#include "KitbagCommands.h"
#include "KitbagJniUtf.h"
#include "kitbag_api.h"

using kitbag::JniUtf;

extern "C" {

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneStart(JNIEnv*, jobject, jdouble voice) {
  return static_cast<jint>(kitbag::commandToneStart(voice));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeTonePlay(JNIEnv*, jobject, jdouble voice,
                                                               jdouble lengthMs) {
  return static_cast<jint>(kitbag::commandTonePlay(voice, lengthMs));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneStop(JNIEnv*, jobject, jdouble voice) {
  return static_cast<jint>(kitbag::commandToneStop(voice));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetNote(JNIEnv*, jobject, jdouble voice,
                                                                  jdouble midiNote) {
  return static_cast<jint>(kitbag::commandToneSetNote(voice, midiNote));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetInterval(JNIEnv*, jobject,
                                                                      jdouble voice,
                                                                      jdouble interval) {
  return static_cast<jint>(kitbag::commandToneSetInterval(voice, interval));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetVoicing(JNIEnv*, jobject,
                                                                     jdouble voice,
                                                                     jdouble voicing) {
  return static_cast<jint>(kitbag::commandToneSetVoicing(voice, voicing));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetTimbre(JNIEnv*, jobject,
                                                                    jdouble voice,
                                                                    jdouble timbre) {
  return static_cast<jint>(kitbag::commandToneSetTimbre(voice, timbre));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetFineCents(JNIEnv*, jobject,
                                                                       jdouble voice,
                                                                       jdouble cents) {
  return static_cast<jint>(kitbag::commandToneSetFineCents(voice, cents));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneSetLevel(JNIEnv*, jobject,
                                                                   jdouble voice,
                                                                   jdouble level) {
  return static_cast<jint>(kitbag::commandToneSetLevel(voice, level));
}

JNIEXPORT jint JNICALL
Java_com_kitbag_corenative_KitbagCommandsModule_nativeToneLoadInstrument(JNIEnv* env, jobject,
                                                                         jdouble timbre,
                                                                         jstring directory) {
  const JniUtf utf(env, directory);
  if (utf.get() == nullptr) return static_cast<jint>(KB_ERROR_INVALID_ARGUMENT);
  return static_cast<jint>(kitbag::commandToneLoadInstrument(timbre, utf.get()));
}

}  // extern "C"

#endif  // __ANDROID__
