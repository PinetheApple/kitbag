package com.kitbag.corenative.library

import android.content.Intent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class SharedUrisTest {
  private fun taken(action: String, vararg uris: String) =
    SharedUris.taken(action, uris.toList()) { it.substringBefore(':') }

  @Test
  fun `a kitbag link opened as VIEW is not a shared file`() {
    assertEquals(emptyList<String>(), taken(Intent.ACTION_VIEW, "kitbag:///settings/tool-downloads"))
  }

  @Test
  fun `a file opened as VIEW is taken`() {
    val content = "content://downloads/document/42"
    val file = "file:///sdcard/Download/Everlong.mp3"
    assertEquals(listOf(content), taken(Intent.ACTION_VIEW, content))
    assertEquals(listOf(file), taken(Intent.ACTION_VIEW, file))
  }

  @Test
  fun `a shared uri that is not a file is still taken and read as unreadable`() {
    val link = "kitbag://stemdeck"
    val web = "https://example.test/song.mp3"
    assertEquals(listOf(link), taken(Intent.ACTION_SEND, link))
    assertEquals(listOf(web), taken(Intent.ACTION_SEND_MULTIPLE, web))
    assertFalse(SharedUris.isFile("https"))
  }
}
