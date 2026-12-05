package com.kitbag.corenative.tools

import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.InputStream

internal fun interface ToolBundleSource {
  fun read(asset: String, maxBytes: Long): ByteArray?
}

internal class AssetBundledToolSource(private val open: (String) -> InputStream) : ToolBundleSource {
  // One byte past the cap lets an oversized copy fail the sha256 check without reading all of it.
  override fun read(asset: String, maxBytes: Long): ByteArray? =
    try {
      open(asset).use { it.readAtMost(maxBytes + 1) }
    } catch (error: FileNotFoundException) {
      null
    }

  private fun InputStream.readAtMost(limit: Long): ByteArray {
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(BUFFER_BYTES)
    while (out.size() < limit) {
      val read = read(buffer, 0, minOf(buffer.size.toLong(), limit - out.size()).toInt())
      if (read < 0) break
      out.write(buffer, 0, read)
    }
    return out.toByteArray()
  }

  private companion object {
    const val BUFFER_BYTES = 64 * 1024
  }
}
