package com.kitbag.corenative.tools

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class NoShippedTestKeysTest {
  private val testKeyId = Regex("\"" + Regex.escape(RULES.pinKeyIdField) + "\"\\s*:\\s*\"" + Regex.escape(RULES.testKeyPrefix))

  private val debugPins = File(APP_GITHUB_DEBUG_PINS).readText()

  private fun testKeysUnder(dir: File): List<String> =
    dir.walkTopDown().filter { it.isFile && testKeyId.containsMatchIn(it.readText(Charsets.ISO_8859_1)) }
      .map { it.path }.toList()

  @Test
  fun `no test- key is pinned in the main or github source sets`() {
    val mustExist = listOf(File(CORE_NATIVE_MAIN), File(CORE_NATIVE_GITHUB), File(APP_MAIN), File(APP_GITHUB))
    for (dir in mustExist) assertTrue("${dir.absolutePath} must exist, or this test checks nothing", dir.isDirectory)

    val found = mustExist.flatMap { testKeysUnder(it) }

    assertEquals(emptyList<String>(), found)
  }

  @Test
  fun `the debug pin file pins only test- keys, a tool key among them`() {
    val pins = JSONObject(debugPins).getJSONArray(RULES.pinKeysField)
    val keys = (0 until pins.length()).map { pins.getJSONObject(it) }

    assertTrue(keys.any { it.getString(RULES.pinRoleField) == RULES.toolRole })
    assertEquals(emptyList<String>(), keys.map { it.getString(RULES.pinKeyIdField) }.filterNot { it.startsWith(RULES.testKeyPrefix) })
  }

  @Test
  fun `the debug pin file parses as a key ring`() {
    ToolKeyRing.parse(debugPins, emptySet(), RULES)
  }

  @Test
  fun `the scan finds a test- key planted in a pin file`() {
    val dir = Files.createTempDirectory("kitbag-pins").toFile().apply { deleteOnExit() }
    File(dir, RULES.keyPinsFile).writeText(TestPins.json(TestPins.tool(TestToolKey.generate("planted"), TestPins.CURRENT)))

    assertEquals(1, testKeysUnder(dir).size)
  }

  private companion object {
    const val CORE_NATIVE_MAIN = "src/main"
    const val CORE_NATIVE_GITHUB = "src/github"
    const val APP_MAIN = "../../app-shell/android/app/src/main"
    const val APP_GITHUB = "../../app-shell/android/app/src/github"
    const val APP_GITHUB_DEBUG_PINS = "../../app-shell/android/app/src/githubDebug/assets/tool-keys.json"
  }
}
