package com.kitbag.corenative.transport

internal enum class SongStartHandoff {
  NOTIFY_APP,
  END_PLAY_ALONG,
  NOTHING;

  companion object {
    fun of(following: Boolean, appListening: Boolean): SongStartHandoff =
      when {
        appListening -> NOTIFY_APP
        following -> END_PLAY_ALONG
        else -> NOTHING
      }
  }
}
