package com.kitbag.corenative.tone

import java.io.File
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.Executor
import java.util.concurrent.RejectedExecutionException

sealed interface InstrumentLoad {
  data class Loaded(val result: Int) : InstrumentLoad

  data class Refused(val message: String, val cause: Throwable?) : InstrumentLoad
}

class InstrumentLoads(private val executor: Executor, private val assets: InstrumentAssets) {
  fun load(name: String, native: (String) -> Int, done: (InstrumentLoad) -> Unit) {
    try {
      executor.execute { done(loadOrRefuse(name, native)) }
    } catch (error: RejectedExecutionException) {
      done(InstrumentLoad.Refused("Instrument loads have stopped", error))
    }
  }

  private fun loadOrRefuse(name: String, native: (String) -> Int): InstrumentLoad =
    try {
      assets.load(name, native)
    } catch (error: Throwable) {
      InstrumentLoad.Refused("Could not load instrument $name", error)
    }
}

class InstrumentAssets(
  private val list: (String) -> Array<String>?,
  private val open: (String) -> InputStream,
  private val cacheDir: File,
) {
  fun load(name: String, native: (String) -> Int): InstrumentLoad {
    val directory =
      try {
        unpack(name)
      } catch (error: IOException) {
        return InstrumentLoad.Refused("Could not unpack instrument $name", error)
      }
    return directory?.let { InstrumentLoad.Loaded(native(it.path)) }
      ?: InstrumentLoad.Refused("No instrument named $name", null)
  }

  fun unpack(name: String): File? {
    if (!NAME.matches(name)) return null
    val source = "$ASSET_DIR/$name"
    val files = list(source).orEmpty()
    if (files.isEmpty()) return null
    val target = File(File(cacheDir, ASSET_DIR), name)
    val complete = File(target, COMPLETE_MARKER)
    if (complete.exists()) return target
    target.deleteRecursively()
    if (!target.mkdirs()) throw IOException("Could not create $target")
    files.forEach { file ->
      open("$source/$file").use { input ->
        File(target, file).outputStream().use { output -> input.copyTo(output) }
      }
    }
    if (!complete.createNewFile()) throw IOException("Could not mark $target unpacked")
    return target
  }

  companion object {
    const val ASSET_DIR = "instruments"
    const val COMPLETE_MARKER = ".unpacked"
    private const val MAX_NAME_CHARS = 32
    private val NAME = Regex("[a-z]{1,$MAX_NAME_CHARS}")
  }
}
