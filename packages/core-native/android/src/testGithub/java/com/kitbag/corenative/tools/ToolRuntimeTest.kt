package com.kitbag.corenative.tools

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ToolRuntimeTest {
  @Test
  fun `the generated host runtime names the bytecode version and every runtime package`() {
    val host = ToolRuntime.host

    assertTrue(host.bytecodeVersion > 0)
    assertEquals(RULES.runtimePackageFields.toSet(), host.packages.keys)
    assertTrue(host.packages.values.none { it.isBlank() })
  }

  @Test
  fun `a manifest's runtime reads into the same shape as the host's`() {
    val key = TestToolKey.generate("runtime")
    val ring = TestPins.ring(TestPins.tool(key, TestPins.CURRENT))

    val tool = ToolVerifier(RULES, ring, null).verify(TestTool.signed(key), TestTool.ID, ToolKeyUse.LOAD)

    assertEquals(TestTool.RUNTIME, tool.manifest.runtime)
  }
}
