package com.kitbag.corenative.library

import java.io.ByteArrayOutputStream
import java.io.InputStream

// At most maxBytes + one buffer is read.
internal fun readBytesCapped(input: InputStream, maxBytes: Long): ByteArray? {
  val out = ByteArrayOutputStream()
  val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
  while (true) {
    val read = input.read(buffer)
    if (read < 0) return out.toByteArray()
    if (out.size() + read > maxBytes) return null
    out.write(buffer, 0, read)
  }
}
