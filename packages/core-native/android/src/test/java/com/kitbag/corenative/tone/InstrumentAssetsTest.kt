package com.kitbag.corenative.tone

import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.file.Files
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class InstrumentAssetsTest {
  private val cacheDir: File = Files.createTempDirectory("instruments").toFile()
  private val shipped =
    mapOf(
      "instruments/piano/instrument.txt" to "kitbag-instrument 1".toByteArray(),
      "instruments/piano/piano-060.flac" to byteArrayOf(1, 2, 3),
    )
  private val opened = mutableListOf<String>()

  private fun list(dir: String): Array<String> =
    shipped.keys.filter { it.startsWith("$dir/") }.map { it.removePrefix("$dir/") }.toTypedArray()

  private fun open(path: String): InputStream {
    opened += path
    return ByteArrayInputStream(shipped[path] ?: throw IOException("no asset $path"))
  }

  private val assets = InstrumentAssets(::list, ::open, cacheDir)

  @Test
  fun unpacksEveryShippedFileIntoTheCache() {
    val dir = assets.unpack("piano")
    assertEquals(File(File(cacheDir, InstrumentAssets.ASSET_DIR), "piano"), dir)
    assertArrayEquals(byteArrayOf(1, 2, 3), File(dir, "piano-060.flac").readBytes())
    assertEquals("kitbag-instrument 1", File(dir, "instrument.txt").readText())
  }

  @Test
  fun reusesAnUnpackedInstrument() {
    assets.unpack("piano")
    opened.clear()
    assertEquals(File(File(cacheDir, InstrumentAssets.ASSET_DIR), "piano"), assets.unpack("piano"))
    assertTrue(opened.isEmpty())
  }

  @Test
  fun refusesAnInstrumentThatIsNotShipped() {
    assertNull(assets.unpack("organ"))
  }

  @Test
  fun refusesANameThatCouldLeaveTheAssetDir() {
    listOf("../piano", "piano/..", "Piano", "", "a b").forEach { assertNull(it, assets.unpack(it)) }
  }
}
