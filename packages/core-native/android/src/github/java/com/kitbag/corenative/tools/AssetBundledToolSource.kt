package com.kitbag.corenative.tools

import com.kitbag.corenative.library.readBytesCapped
import java.io.FileNotFoundException
import java.io.InputStream

internal fun interface ToolBundleSource {
  fun read(asset: String, maxBytes: Long): ByteArray?
}

internal class AssetBundledToolSource(private val open: (String) -> InputStream) : ToolBundleSource {
  override fun read(asset: String, maxBytes: Long): ByteArray? =
    try {
      open(asset).use { input ->
        readBytesCapped(input, maxBytes) ?: reject(ToolRejection.TOO_LARGE, "$asset is larger than its indexed $maxBytes bytes")
      }
    } catch (error: FileNotFoundException) {
      null
    }
}
