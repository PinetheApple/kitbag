package com.kitbag.corenative.transport

internal enum class SongStartRefusal {
  STOP_IN_APP,
  END_PLAY_ALONG,
  NOTHING;

  companion object {
    fun of(following: Boolean, appListening: Boolean): SongStartRefusal =
      when {
        !following -> NOTHING
        appListening -> STOP_IN_APP
        else -> END_PLAY_ALONG
      }
  }
}
