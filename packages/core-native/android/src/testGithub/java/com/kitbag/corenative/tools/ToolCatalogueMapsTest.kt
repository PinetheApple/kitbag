package com.kitbag.corenative.tools

import com.facebook.react.bridge.JavaOnlyArray
import com.facebook.react.bridge.JavaOnlyMap
import com.facebook.react.bridge.ReadableMap
import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class ToolCatalogueMapsTest {
  private val root: File = Files.createTempDirectory("kitbag-catalogue-maps").toFile().apply { deleteOnExit() }
  private val installed = InstalledTools(root, RULES)
  private val key = TestToolKey.generate("catalogue-maps")
  private val ring = TestPins.ring(TestPins.tool(key, TestPins.CURRENT))
  private val check = InstalledToolCheck(installed, RULES, TestTool.compatibility(), FixedTrust(ring))
  private val maps = ToolCatalogueMaps(::JavaOnlyMap, ::JavaOnlyArray)

  private fun put(id: String, kbt: ByteArray) {
    installed.kbtFile(id).apply { parentFile!!.mkdirs() }.writeBytes(kbt)
  }

  private fun tools(): Map<String, ReadableMap> {
    val sample = TestTool.signed(key, TestTool.manifest(key.keyId).put("requires", JSONArray(listOf("chords"))))
    val tooNew = TestTool.manifest(key.keyId, id = OLD).apply { remove("homeTile") }
    tooNew.getJSONObject("host").put("minVersionCode", TestIndex.HOST_VERSION_CODE + 1)
    put(TestTool.ID, sample)
    put(OLD, TestTool.signed(key, tooNew))
    val stranger = TestToolKey.generate("catalogue-stranger")
    put(BROKEN, TestTool.signed(stranger, TestTool.manifest(stranger.keyId, id = BROKEN)))
    val index = ToolIndexVerifier(RULES, ring, TestIndex.HOST_VERSION_CODE)
      .verify(TestIndex.of(key, TestIndex.entry(sample), TestIndex.entry(TestTool.signed(key), id = LISTED).put("hasHomeTile", true)))
    val marks = mapOf(TestTool.ID to HighWaterMark(TestTool.VERSION, "a".repeat(SHA_HEX)))
    val lifecycles = mapOf(OLD to ToolLifecycleState(ToolLifecycle.WITHDRAWN, replacementAvailable = true))
    val catalogue = ToolCatalogue(index, null, check.all(), marks, null, lifecycles)
    val array = maps.catalogue(catalogue).getArray("tools")!!
    return (0 until array.size()).map { array.getMap(it)!! }.associateBy { it.getString("toolId")!! }
  }

  private fun strings(map: ReadableMap, key: String): List<String> {
    val array = map.getArray(key)!!
    return (0 until array.size()).map { array.getString(it)!! }
  }

  @Test
  fun `each tool carries every catalogue field`() {
    val tools = tools()

    assertEquals(setOf(TestTool.ID, OLD, BROKEN, LISTED), tools.keys)
    for (tool in tools.values) assertEquals(TOOL_FIELDS, (tool as JavaOnlyMap).toHashMap().keys)
  }

  @Test
  fun `a verified install maps its manifest, home tile and index listing`() {
    val sample = tools().getValue(TestTool.ID)
    val manifest = sample.getMap("installedManifest")!!

    assertEquals(MANIFEST_FIELDS, (manifest as JavaOnlyMap).toHashMap().keys)
    assertEquals(TestTool.VERSION, sample.getString("installedVersion"))
    assertNull(sample.getString("installedProblem"))
    assertEquals(listOf("chords"), strings(sample, "requires"))
    assertEquals(TestTool.unpackedSize().toDouble(), sample.getDouble("unpackedBytes"), 0.0)
    assertEquals("Sample", manifest.getString("name"))
    assertEquals(listOf(RULES.routePrefix + TestTool.ID), strings(manifest, "routes"))
    assertEquals(listOf("chords"), strings(manifest, "requires"))
    assertEquals(emptyList<String>(), strings(manifest, "capabilities"))
    assertEquals(TestTool.unpackedSize().toDouble(), manifest.getDouble("unpackedBytes"), 0.0)
    assertEquals(TestIndex.HOST_VERSION_NAME, manifest.getString("builtWith"))
    assertTrue(sample.isNull("hasHomeTile"))
    assertTrue(manifest.isNull("summary"))
    assertTrue(manifest.isNull("changelog"))
    val tile = manifest.getMap("homeTile")!!
    assertEquals("Sample", tile.getString("label"))
    assertEquals(RULES.routePrefix + TestTool.ID, tile.getString("route"))
  }

  @Test
  fun `an incompatible install keeps its build, an unverifiable one keeps nothing`() {
    val tools = tools()
    val old = tools.getValue(OLD)
    val broken = tools.getValue(BROKEN)

    assertEquals(ToolRejection.INCOMPATIBLE.code, old.getString("installedProblem"))
    assertEquals(TestTool.VERSION, old.getString("installedVersion"))
    assertEquals(SHA_HEX, old.getString("installedManifestSha256")?.length)
    assertTrue(old.getMap("installedManifest")!!.isNull("homeTile"))
    assertEquals(ToolRejection.UNTRUSTED_KEY.code, broken.getString("installedProblem"))
    for (field in listOf("installedVersion", "installedManifestSha256", "installedManifest")) assertTrue(field, broken.isNull(field))
  }

  @Test
  fun `a tool's lifecycle maps to its generated code, and a sound tool has none`() {
    val tools = tools()

    assertEquals(ToolLifecycle.WITHDRAWN.code, tools.getValue(OLD).getString("lifecycle"))
    assertTrue(tools.getValue(OLD).getBoolean("replacementAvailable"))
    assertTrue(tools.getValue(TestTool.ID).isNull("lifecycle"))
    assertFalse(tools.getValue(TestTool.ID).getBoolean("replacementAvailable"))
  }

  @Test
  fun `a tool only in the index has no installed manifest and its listing`() {
    val listed = tools().getValue(LISTED)

    assertTrue(listed.isNull("installedManifest"))
    assertTrue(listed.isNull("installedVersion"))
    assertTrue(listed.getBoolean("hasHomeTile"))
    assertEquals(emptyList<String>(), strings(listed, "requires"))
    assertEquals(TestTool.unpackedSize().toDouble(), listed.getDouble("unpackedBytes"), 0.0)
  }

  private companion object {
    const val OLD = "old-tool"
    const val BROKEN = "broken"
    const val LISTED = "listed"
    const val SHA_HEX = 64
    val TOOL_FIELDS = setOf(
      "toolId", "name", "icon", "summary", "version", "sizeBytes", "capabilities", "unpackedBytes", "requires",
      "installedVersion", "installedManifestSha256", "installedBytes", "installedProblem", "highWaterVersion", "installedManifest",
      "lifecycle", "replacementAvailable", "hasHomeTile",
    )
    val MANIFEST_FIELDS = setOf(
      "name", "icon", "summary", "routes", "homeTile", "requires", "capabilities", "unpackedBytes", "builtWith", "changelog",
    )
  }
}
