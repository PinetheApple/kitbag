package com.kitbag.corenative.tools

import com.kitbag.corenative.library.JsonStateFile
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.json.JSONObject
import java.io.File
import java.nio.file.Files

class ToolTrustTest {
  private val revocation = TestToolKey.generate("revocation-1")
  private val nextRevocation = TestToolKey.generate("revocation-2")
  private val tools = TestToolKey.generate("tools-1")
  private val store = MemoryStatusStore()
  private val now = TestStatus.ms(TestStatus.ISSUED_AT)

  private fun pins(vararg revocationKeys: TestToolKey) =
    TestPins.json(*revocationKeys.map(TestStatus::revocation).toTypedArray(), TestPins.tool(tools, TestPins.CURRENT))

  private fun trust(
    baked: ToolStatus = TestStatus.parsed(TestStatus.json(revocation.keyId, TestStatus.EARLIER)),
    pins: String = pins(revocation),
    clock: Long = now,
  ) = ToolTrust(pins, RULES, baked, store) { clock }

  private fun revokingTools(issuedAt: String, signer: TestToolKey = revocation) =
    TestStatus.signed(signer, TestStatus.json(signer.keyId, issuedAt, revokedKeys = listOf(tools.keyId)))

  private fun revokingNothing(issuedAt: String, signer: TestToolKey = revocation) =
    TestStatus.signed(signer, TestStatus.json(signer.keyId, issuedAt))

  private fun toolsTrusted(trust: ToolTrust) = trust.keys.signer(tools.keyId, ToolKeyUse.LOAD) != null

  private fun baked(issuedAt: String, revokedKeys: List<String> = emptyList()) =
    TestStatus.parsed(TestStatus.json(revocation.keyId, issuedAt, revokedKeys = revokedKeys))

  private val tool = ToolVerifier(RULES, TestPins.ring(TestPins.tool(tools, TestPins.CURRENT)), null)
    .verify(TestTool.signed(tools), TestTool.ID, ToolKeyUse.LOAD)

  private fun fileStore(file: File, warnings: MutableList<String>) =
    FileToolStatusStore(JsonStateFile(file, UNREADABLE) { message, _ -> warnings += message })

  @Test
  fun `a newer status signed by a pinned revocation key takes its revoked keys out of the ring`() {
    val trust = trust()
    assertTrue(toolsTrusted(trust))

    assertTrue(trust.accept(revokingTools(TestStatus.ISSUED_AT)))

    assertFalse(toolsTrusted(trust))
    assertNotNull(store.saved)
  }

  @Test
  fun `a status issued more than a day ahead of the clock is refused, and one a day ahead is not`() {
    val dayAhead = trust(clock = TestStatus.ms(TestStatus.LATER) - 1)

    assertEquals(ToolRejection.STATUS, rejectedWith { dayAhead.accept(revokingNothing(TestStatus.LATEST)) }?.rejection)
    assertNull(store.saved)
    assertTrue(dayAhead.accept(revokingNothing(TestStatus.LATER)))
  }

  @Test
  fun `a status signed by a key the baked-in list revokes is refused`() {
    val baked = TestStatus.parsed(TestStatus.json(revocation.keyId, TestStatus.EARLIER, revokedKeys = listOf(revocation.keyId)))
    val trust = trust(baked)

    assertEquals(ToolRejection.UNTRUSTED_KEY, rejectedWith { trust.accept(revokingTools(TestStatus.ISSUED_AT)) }?.rejection)
    assertTrue(toolsTrusted(trust))
    assertNull(store.saved)
  }

  @Test
  fun `a status signed by a key an accepted status revoked is refused`() {
    val trust = trust(pins = pins(revocation, nextRevocation))
    val retiring = TestStatus.json(nextRevocation.keyId, TestStatus.ISSUED_AT, revokedKeys = listOf(revocation.keyId))
    assertTrue(trust.accept(TestStatus.signed(nextRevocation, retiring)))

    assertEquals(ToolRejection.UNTRUSTED_KEY, rejectedWith { trust.accept(revokingTools(TestStatus.LATER)) }?.rejection)
  }

  @Test
  fun `a status that revokes its own signer is refused`() {
    val selfRevoking = TestStatus.json(revocation.keyId, TestStatus.ISSUED_AT, revokedKeys = listOf(revocation.keyId))

    assertEquals(ToolRejection.UNTRUSTED_KEY, rejectedWith { trust().accept(TestStatus.signed(revocation, selfRevoking)) }?.rejection)
  }

  @Test
  fun `a status signed by a tool key is refused`() {
    val trust = trust()

    assertEquals(ToolRejection.UNTRUSTED_KEY, rejectedWith { trust.accept(revokingTools(TestStatus.ISSUED_AT, tools)) }?.rejection)
  }

  @Test
  fun `a status whose bytes changed after signing is refused`() {
    val signed = revokingTools(TestStatus.ISSUED_AT)
    val tampered = SignedToolStatus(String(signed.bytes).replace(tools.keyId, "test-tools-2").toByteArray(), signed.signature)

    assertEquals(ToolRejection.SIGNATURE, rejectedWith { trust().accept(tampered) }?.rejection)
  }

  @Test
  fun `an older status cannot replace a newer one, so a replay cannot un-revoke`() {
    val trust = trust(clock = TestStatus.ms(TestStatus.LATER))
    val newer = revokingTools(TestStatus.LATER)
    assertTrue(trust.accept(newer))

    assertFalse(trust.accept(revokingNothing(TestStatus.ISSUED_AT)))
    assertFalse(trust.accept(revokingNothing(TestStatus.LATER)))

    assertFalse(toolsTrusted(trust))
    assertSame(newer, store.saved)
  }

  @Test
  fun `a status no newer than the baked-in list is ignored`() {
    val trust = trust(TestStatus.parsed(TestStatus.json(revocation.keyId, TestStatus.ISSUED_AT)))

    assertFalse(trust.accept(revokingTools(TestStatus.EARLIER)))
    assertTrue(toolsTrusted(trust))
    assertNull(store.saved)
  }

  @Test
  fun `the accepted status outlives a restart, and a replay after it is still ignored`() {
    trust(clock = TestStatus.ms(TestStatus.LATER)).accept(revokingTools(TestStatus.LATER))

    val restarted = trust()

    assertFalse(toolsTrusted(restarted))
    assertFalse(restarted.accept(revokingNothing(TestStatus.ISSUED_AT)))
  }

  @Test
  fun `a stored status whose key this build no longer pins falls back to the baked-in list`() {
    trust().accept(revokingTools(TestStatus.LATER))

    val updated = trust(pins = pins(nextRevocation))

    assertTrue(toolsTrusted(updated))
    assertTrue(updated.accept(revokingNothing(TestStatus.ISSUED_AT, nextRevocation)))
  }

  @Test
  fun `a newer baked-in list replaces an older stored status, lifting a key revocation only the stored one made`() {
    trust().accept(revokingTools(TestStatus.ISSUED_AT))

    assertFalse(toolsTrusted(trust()))
    assertTrue(toolsTrusted(trust(baked(TestStatus.LATER))))
  }

  @Test
  fun `a newer baked-in revocation holds against an older stored status that does not make it`() {
    trust().accept(revokingNothing(TestStatus.ISSUED_AT))

    assertFalse(toolsTrusted(trust(baked(TestStatus.LATER, revokedKeys = listOf(tools.keyId)))))
  }

  @Test
  fun `a newer baked-in list lifts a build revocation an older stored status made`() {
    val build = RevokedToolBuild(tool.id, tool.manifest.version, tool.manifestSha256)
    trust().accept(TestStatus.signed(revocation, TestStatus.json(revocation.keyId, revokedTools = listOf(build))))

    assertTrue(trust().revokes(tool.id, tool.manifest.version, tool.manifestSha256))
    assertFalse(trust(baked(TestStatus.LATER)).revokes(tool.id, tool.manifest.version, tool.manifestSha256))
  }

  @Test
  fun `a status that lists a tool in disabledTools pauses it until a newer status drops it`() {
    val trust = trust(clock = TestStatus.ms(TestStatus.LATER))
    trust.accept(TestStatus.signed(revocation, TestStatus.json(revocation.keyId, disabledTools = listOf(TestTool.ID))))

    assertTrue(trust.pauses(TestTool.ID))
    assertFalse(trust.pauses(OTHER_ID))
    assertTrue(trust.accept(revokingNothing(TestStatus.LATER)))
    assertFalse(trust.pauses(TestTool.ID))
  }

  @Test
  fun `a corrupt stored status file falls back to the baked-in list`() {
    val dir = Files.createTempDirectory("kitbag-status").toFile().apply { deleteOnExit() }
    val corruptions = listOf<(String) -> String>({ it.dropLast(1) }, { NOT_HEX + it })
    for ((index, corrupt) in corruptions.withIndex()) {
      val file = File(dir, "status-$index.json")
      val warnings = mutableListOf<String>()
      fileStore(file, warnings).write(revokingNothing(TestStatus.ISSUED_AT))
      val json = JSONObject(file.readText())
      json.keys().asSequence().toList().forEach { json.put(it, corrupt(json.getString(it))) }
      file.writeText(json.toString())

      val trust = ToolTrust(pins(revocation), RULES, baked(TestStatus.EARLIER, listOf(tools.keyId)), fileStore(file, warnings))

      assertFalse(toolsTrusted(trust))
      assertEquals(1, warnings.size)
    }
  }

  @Test
  fun `a tool key the baked-in list revokes signs nothing`() {
    val baked = TestStatus.parsed(TestStatus.json(revocation.keyId, TestStatus.EARLIER, revokedKeys = listOf(tools.keyId)))

    assertFalse(toolsTrusted(trust(baked)))
  }

  private companion object {
    const val UNREADABLE = "the baked-in list applies"
    const val NOT_HEX = "zz"
    const val OTHER_ID = "other-tool"
  }
}
