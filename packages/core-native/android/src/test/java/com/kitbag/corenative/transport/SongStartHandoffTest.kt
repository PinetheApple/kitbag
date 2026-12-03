package com.kitbag.corenative.transport

import org.junit.Assert.assertEquals
import org.junit.Test

class SongStartHandoffTest {
  @Test
  fun `a start with the app listening is handed to the app while play along follows`() {
    assertEquals(SongStartHandoff.NOTIFY_APP, SongStartHandoff.of(following = true, appListening = true))
  }

  @Test
  fun `a start with the app listening is handed to the app when nothing follows`() {
    assertEquals(SongStartHandoff.NOTIFY_APP, SongStartHandoff.of(following = false, appListening = true))
  }

  @Test
  fun `a start with no app listening ends play along natively while it follows`() {
    assertEquals(SongStartHandoff.END_PLAY_ALONG, SongStartHandoff.of(following = true, appListening = false))
  }

  @Test
  fun `a start with no app listening and nothing following does nothing`() {
    assertEquals(SongStartHandoff.NOTHING, SongStartHandoff.of(following = false, appListening = false))
  }
}
