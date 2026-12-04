package com.kitbag.corenative.tone

import java.io.ByteArrayInputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.file.Files
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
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
  private var failOn: String? = null

  private fun list(dir: String): Array<String> =
    shipped.keys.filter { it.startsWith("$dir/") }.map { it.removePrefix("$dir/") }.toTypedArray()

  private fun open(path: String): InputStream {
    opened += path
    if (path == failOn) throw IOException("read failed: EIO")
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

  private fun pianoDir() = File(File(cacheDir, InstrumentAssets.ASSET_DIR), "piano")

  @Test
  fun wipesAndRedoesAnUnpackThatNeverFinished() {
    val dir = pianoDir()
    dir.mkdirs()
    File(dir, "stale.flac").writeText("left by a killed unpack")
    assets.unpack("piano")
    assertTrue(File(dir, InstrumentAssets.COMPLETE_MARKER).exists())
    assertEquals(false, File(dir, "stale.flac").exists())
    assertArrayEquals(byteArrayOf(1, 2, 3), File(dir, "piano-060.flac").readBytes())
  }

  @Test
  fun leavesNoMarkerWhenAReadFailsPartWay() {
    failOn = "instruments/piano/piano-060.flac"
    assertThrows(IOException::class.java) { assets.unpack("piano") }
    assertEquals(false, File(pianoDir(), InstrumentAssets.COMPLETE_MARKER).exists())
    failOn = null
    assets.unpack("piano")
    assertTrue(File(pianoDir(), InstrumentAssets.COMPLETE_MARKER).exists())
  }

  @Test
  fun loadsFromTheUnpackedDirectoryAndPassesTheEngineResult() {
    val seen = mutableListOf<String>()
    val outcome = assets.load("piano") { path -> seen += path; ENGINE_RESULT }
    assertEquals(InstrumentLoad.Loaded(ENGINE_RESULT), outcome)
    assertEquals(listOf(pianoDir().path), seen)
  }

  @Test
  fun refusesAnUnknownInstrumentWithoutCallingTheEngine() {
    val outcome = assets.load("organ") { throw AssertionError("engine called") }
    assertEquals(InstrumentLoad.Refused("No instrument named organ", null), outcome)
  }

  @Test
  fun refusesAFailedUnpackWithItsCause() {
    failOn = "instruments/piano/instrument.txt"
    val outcome = assets.load("piano") { throw AssertionError("engine called") }
    assertTrue(outcome is InstrumentLoad.Refused)
    assertTrue((outcome as InstrumentLoad.Refused).cause is IOException)
  }


  @Test
  fun unpacksAndLoadsOnlyOnTheExecutorNotTheCaller() {
    val queued = mutableListOf<Runnable>()
    val loads = InstrumentLoads(Executor { runnable -> queued.add(runnable) }, assets)
    val seen = mutableListOf<InstrumentLoad>()
    var engineCalls = 0
    loads.load("piano", { engineCalls += 1; ENGINE_RESULT }) { seen += it }
    assertTrue(opened.isEmpty())
    assertEquals(0, engineCalls)
    assertTrue(seen.isEmpty())
    queued.forEach { it.run() }
    assertEquals(listOf<InstrumentLoad>(InstrumentLoad.Loaded(ENGINE_RESULT)), seen)
    assertEquals(1, engineCalls)
  }

  @Test
  fun refusesALoadThatThrowsAnythingSoThePromiseSettles() {
    val loads = InstrumentLoads(Executor { runnable -> runnable.run() }, assets)
    val seen = mutableListOf<InstrumentLoad>()
    loads.load("piano", { throw IllegalStateException("decoder crashed") }) { seen += it }
    val refused = seen.single() as InstrumentLoad.Refused
    assertTrue(refused.cause is IllegalStateException)
  }

  @Test
  fun refusesALoadAfterTheExecutorHasShutDown() {
    val stopped = Executors.newSingleThreadExecutor().apply { shutdown() }
    val loads = InstrumentLoads(stopped, assets)
    val seen = mutableListOf<InstrumentLoad>()
    loads.load("piano", { ENGINE_RESULT }) { seen += it }
    val refused = seen.single() as InstrumentLoad.Refused
    assertTrue(refused.cause is RejectedExecutionException)
  }

  private companion object {
    const val ENGINE_RESULT = 7
  }
}
