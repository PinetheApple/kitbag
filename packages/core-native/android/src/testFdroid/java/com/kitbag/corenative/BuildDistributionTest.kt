package com.kitbag.corenative

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class BuildDistributionTest {
  @Test
  fun `the fdroid build registers no KitbagTools module`() {
    assertEquals(Distribution.FDROID, BuildDistribution.distribution)
    assertTrue(BuildDistribution.modules.none { it.name == NativeKitbagToolsSpec.NAME })
  }

  @Test
  fun `the fdroid build compiles no tool installer, loader or downloader class`() {
    for (name in DOWNLOAD_CLASSES) {
      assertThrows(name, ClassNotFoundException::class.java) { Class.forName(name) }
    }
  }

  private companion object {
    val DOWNLOAD_CLASSES = listOf(
      "com.kitbag.corenative.KitbagToolsModule",
      "com.kitbag.corenative.tools.ToolInstaller",
      "com.kitbag.corenative.tools.InstalledToolLoader",
      "com.kitbag.corenative.tools.ToolDownloader",
      "com.kitbag.corenative.tools.VerifiedToolHandoff",
    )
  }
}
