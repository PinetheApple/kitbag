package com.kitbag.corenative.tone

import java.io.File
import java.io.IOException
import java.io.InputStream

class InstrumentAssets(
  private val list: (String) -> Array<String>?,
  private val open: (String) -> InputStream,
  private val cacheDir: File,
) {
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
