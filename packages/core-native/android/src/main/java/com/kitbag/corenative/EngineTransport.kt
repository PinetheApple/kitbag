package com.kitbag.corenative

internal object EngineTransport {
  init {
    System.loadLibrary("kitbag_jsi")
  }

  fun start(): Boolean = nativeStart()

  fun pause() = nativePause()

  fun stop() = nativeStop()

  fun stopPlayAlongClick() = nativePlayAlongClickStop()

  fun endPlayAlong() = nativePlayAlongEnd()

  fun setTempo(bpm: Double) = nativeSetTempo(bpm)

  fun currentBpm(): Double = nativeCurrentBpm()

  fun mixerPlay(): Boolean = nativeMixerPlay()

  fun mixerPause() = nativeMixerPause()

  fun mixerStop() = nativeMixerStop()

  fun songStop() = nativeSongStop()

  fun mixerSeek(frame: Long) = nativeMixerSeek(frame.toDouble())

  fun mixerPosition(): Long = nativeMixerPosition().toLong()

  fun mixerPlaying(): Boolean = nativeMixerPlaying()

  fun engineEndCount(): Long = nativeEndCount()

  fun sampleRate(): Double = nativeSampleRate()

  fun mixerRate(): Double = nativeMixerRate()

  private external fun nativeStart(): Boolean
  private external fun nativePause()
  private external fun nativeStop()
  private external fun nativePlayAlongClickStop()
  private external fun nativePlayAlongEnd()
  private external fun nativeSetTempo(bpm: Double)
  private external fun nativeCurrentBpm(): Double
  private external fun nativeMixerPlay(): Boolean
  private external fun nativeMixerPause()
  private external fun nativeMixerStop()
  private external fun nativeSongStop()
  private external fun nativeMixerSeek(frame: Double)
  private external fun nativeMixerPosition(): Double
  private external fun nativeMixerPlaying(): Boolean
  private external fun nativeEndCount(): Long
  private external fun nativeSampleRate(): Double
  private external fun nativeMixerRate(): Double
}
