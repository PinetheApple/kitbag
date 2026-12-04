package com.kitbag.corenative.transport

import org.junit.Assert.assertEquals
import org.junit.Test

class SongStartRefusalTest {
  @Test
  fun `a refused start with nothing following does nothing`() {
    assertEquals(SongStartRefusal.NOTHING, SongStartRefusal.of(following = false, appListening = true))
    assertEquals(SongStartRefusal.NOTHING, SongStartRefusal.of(following = false, appListening = false))
  }

  @Test
  fun `a refused start while play along follows asks a listening app to stop it`() {
    assertEquals(SongStartRefusal.STOP_IN_APP, SongStartRefusal.of(following = true, appListening = true))
  }

  @Test
  fun `a refused start while play along follows with no app listening ends it natively`() {
    assertEquals(SongStartRefusal.END_PLAY_ALONG, SongStartRefusal.of(following = true, appListening = false))
  }
}
