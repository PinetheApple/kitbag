package com.kitbag.corenative

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class HexTest {
  private val bytes = byteArrayOf(0x00, 0x0f, 0xa0.toByte(), 0xff.toByte())
  private val text = "000fa0ff"

  @Test
  fun `encodes every byte as two lowercase digits`() {
    assertEquals(text, hex(bytes))
  }

  @Test
  fun `decodes what it encodes`() {
    assertArrayEquals(bytes, unhex(text))
  }

  @Test(expected = IllegalArgumentException::class)
  fun `rejects an odd-length string`() {
    unhex("abc")
  }
}
