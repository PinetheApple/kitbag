package com.kitbag.corenative.tools

private const val HEX_RADIX = 16
private const val HEX_DIGITS_PER_BYTE = 2

internal fun hex(bytes: ByteArray): String = bytes.joinToString("") { "%02x".format(it) }

internal fun unhex(text: String): ByteArray {
  require(text.length % HEX_DIGITS_PER_BYTE == 0) { "odd hex length" }
  return ByteArray(text.length / HEX_DIGITS_PER_BYTE) {
    text.substring(it * HEX_DIGITS_PER_BYTE, (it + 1) * HEX_DIGITS_PER_BYTE).toInt(HEX_RADIX).toByte()
  }
}
