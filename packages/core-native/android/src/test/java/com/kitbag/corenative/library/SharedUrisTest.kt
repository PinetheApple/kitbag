package com.kitbag.corenative.library

import android.content.Intent
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SharedUrisTest {
  @Test
  fun anAppLinkOpenedAsViewIsAScreenLinkNotAFile() {
    assertTrue(SharedUris.isScreenLink(Intent.ACTION_VIEW, "kitbag"))
  }

  @Test
  fun aFileOpenedAsViewIsNotAScreenLink() {
    assertFalse(SharedUris.isScreenLink(Intent.ACTION_VIEW, "content"))
    assertFalse(SharedUris.isScreenLink(Intent.ACTION_VIEW, "file"))
  }

  @Test
  fun aSharedUriThatIsNotAFileStaysAnUnreadableShare() {
    assertFalse(SharedUris.isScreenLink(Intent.ACTION_SEND, "kitbag"))
    assertFalse(SharedUris.isScreenLink(Intent.ACTION_SEND_MULTIPLE, "https"))
    assertFalse(SharedUris.isFile("https"))
  }
}
