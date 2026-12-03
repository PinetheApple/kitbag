package com.kitbag.corenative.tools

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class InstalledToolCheckTest {
  private val root: File = Files.createTempDirectory("kitbag-installed-check").toFile().apply { deleteOnExit() }
  private val installed = InstalledTools(root, RULES)
  private val key = TestToolKey.generate("installed-check")
  private val ring = TestPins.ring(TestPins.tool(key, TestPins.CURRENT))
  private val check = InstalledToolCheck(installed, RULES, TestTool.compatibility(), FixedTrust(ring))

  private fun put(kbt: ByteArray) {
    installed.kbtFile(TestTool.ID).apply { parentFile!!.mkdirs() }.writeBytes(kbt)
  }

  @Test
  fun `a verified install carries its manifest's listing`() {
    val manifest = TestTool.manifest(key.keyId)
      .put("summary", "A sample tool")
      .put("changelog", "First release.")
      .put("requires", JSONArray(listOf("chords")))
      .put("capabilities", JSONArray(listOf("mic")))
    put(TestTool.signed(key, manifest))

    val state = check.check(TestTool.ID)
    val listed = state.manifest!!

    assertNull(state.problem)
    assertEquals(TestTool.VERSION, listed.version)
    assertEquals("Sample", listed.name)
    assertEquals(TestTool.ID, listed.icon)
    assertEquals("A sample tool", listed.summary)
    assertEquals(listOf(RULES.routePrefix + TestTool.ID), listed.routes)
    assertEquals("Sample", listed.homeTile?.label)
    assertEquals(RULES.routePrefix + TestTool.ID, listed.homeTile?.route)
    assertEquals(listOf("chords"), listed.requires)
    assertEquals(listOf("mic"), listed.capabilities)
    assertEquals(TestTool.unpackedSize(), listed.size)
    assertEquals(TestIndex.HOST_VERSION_NAME, listed.builtWith)
    assertEquals("First release.", listed.changelog)
  }

  @Test
  fun `a manifest without the optional fields lists them as absent`() {
    val manifest = TestTool.manifest(key.keyId).apply { remove("homeTile") }
    put(TestTool.signed(key, manifest))

    val listed = check.check(TestTool.ID).manifest!!

    assertNull(listed.summary)
    assertNull(listed.homeTile)
    assertNull(listed.changelog)
    assertEquals(emptyList<String>(), listed.requires)
  }

  @Test
  fun `a missing or unverifiable install has no manifest`() {
    assertEquals(emptyList<InstalledToolState>(), check.all())
    assertNull(check.check(TestTool.ID).manifest)

    val stranger = TestToolKey.generate("installed-stranger")
    put(TestTool.signed(stranger))
    val unverified = check.all().single()

    assertEquals(ToolRejection.UNTRUSTED_KEY, unverified.problem)
    assertFalse(unverified.keyRevoked)
    assertNull(unverified.manifestSha256)
    assertNull(unverified.manifest)
  }

  @Test
  fun `a build whose pinned signer the status revokes is refused but keeps its manifest as key-revoked`() {
    val revocation = TestToolKey.generate("revocation-1")
    val pins = TestPins.json(TestStatus.revocation(revocation), TestPins.tool(key, TestPins.CURRENT))
    val status = TestStatus.parsed(TestStatus.json(revocation.keyId, revokedKeys = listOf(key.keyId)))
    val kbt = TestTool.signed(key)
    put(kbt)

    val state = InstalledToolCheck(installed, RULES, TestTool.compatibility(), ToolTrust(pins, RULES, status, MemoryStatusStore()))
      .check(TestTool.ID)

    assertEquals(ToolRejection.UNTRUSTED_KEY, state.problem)
    assertTrue(state.keyRevoked)
    assertEquals(TestIndex.manifestSha(kbt), state.manifestSha256)
    assertEquals(TestTool.VERSION, state.manifest?.version)
  }

  @Test
  fun `a verified install that no longer fits this host keeps its manifest and is incompatible`() {
    val tooNew = TestTool.manifest(key.keyId)
    tooNew.getJSONObject("host").put("minVersionCode", TestIndex.HOST_VERSION_CODE + 1)
    val otherApi = TestTool.manifest(key.keyId)
    otherApi.getJSONObject("hostApi").put("major", RULES.hostApiMajor + 1)
    for (manifest in listOf(tooNew, otherApi)) {
      val kbt = TestTool.signed(key, manifest)
      put(kbt)

      val state = check.check(TestTool.ID)

      assertEquals(manifest.toString(), ToolRejection.INCOMPATIBLE, state.problem)
      assertEquals(TestIndex.manifestSha(kbt), state.manifestSha256)
      assertEquals(TestTool.VERSION, state.manifest?.version)
    }
  }

  @Test
  fun `a verified install built for another runtime keeps its manifest and needs an update`() {
    for ((field, manifest) in TestTool.manifestsForOtherRuntimes(key.keyId)) {
      put(TestTool.signed(key, manifest))

      val state = check.check(TestTool.ID)

      assertEquals(field, ToolRejection.INCOMPATIBLE, state.problem)
      assertEquals(TestTool.VERSION, state.manifest?.version)
    }
  }

  @Test
  fun `a tool built against this host API major and any earlier minor fits`() {
    for (minMinor in 0..RULES.hostApiMinor) {
      val manifest = TestTool.manifest(key.keyId)
      manifest.getJSONObject("hostApi").put("minMinor", minMinor)
      put(TestTool.signed(key, manifest))

      assertNull("${RULES.hostApiMajor}.$minMinor", check.check(TestTool.ID).problem)
    }
  }

  @Test
  fun `a tool that needs a newer host API minor is incompatible`() {
    val manifest = TestTool.manifest(key.keyId)
    manifest.getJSONObject("hostApi").put("minMinor", RULES.hostApiMinor + 1)
    put(TestTool.signed(key, manifest))

    assertEquals(ToolRejection.INCOMPATIBLE, check.check(TestTool.ID).problem)
  }
}
