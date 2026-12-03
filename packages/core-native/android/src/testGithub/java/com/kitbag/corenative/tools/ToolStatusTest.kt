package com.kitbag.corenative.tools

import org.junit.Assert.assertEquals
import org.junit.Test
import org.json.JSONArray
import org.json.JSONObject

class ToolStatusTest {
  private fun refused(json: JSONObject) = refused(json.toString().toByteArray())

  private fun refused(bytes: ByteArray) = rejectedWith { ToolStatusParser(RULES).parse(bytes) }?.rejection

  @Test
  fun `a well-formed status file parses into its lists`() {
    val build = RevokedToolBuild(TestTool.ID, TestTool.VERSION, "a".repeat(64))
    val status = TestStatus.parsed(TestStatus.json("test-revocation-1", revokedKeys = listOf("test-tools-1"), revokedTools = listOf(build)))

    assertEquals("test-revocation-1", status.signerKeyId)
    assertEquals(setOf("test-tools-1"), status.revokedKeys)
    assertEquals(listOf(TestTool.ID), status.revokedTools.map { it.id })
    assertEquals(1_795_996_800_000L, status.issuedAtMs)
  }

  @Test
  fun `a malformed status file is refused rather than read in part`() {
    val base = { TestStatus.json("test-revocation-1") }
    val bad = listOf(
      base().put(RULES.statusSchemaField, RULES.statusSchemaVersion + 1),
      base().put(RULES.statusIssuedAtField, "2026-11-30"),
      base().put(RULES.statusIssuedAtField, "2026-13-01T00:00:00Z"),
      base().put(RULES.statusIssuedAtField, "2026-11-30T00:00:00+05:30"),
      base().put(RULES.statusSignatureField, JSONObject().put("alg", "RS256").put("keyId", "test-revocation-1")),
      base().put(RULES.statusRevokedKeysField, JSONArray(listOf("Not A Key"))),
      base().put(RULES.statusRevokedToolsField, JSONArray(listOf(JSONObject().put(RULES.revokedToolIdField, TestTool.ID)))),
      base().put(RULES.statusDisabledToolsField, JSONArray(listOf(3))),
      base().apply { remove(RULES.statusRevokedKeysField) },
    )

    for (json in bad) assertEquals(json.toString(), ToolRejection.STATUS, refused(json))
    assertEquals(ToolRejection.STATUS, refused("[]".toByteArray()))
  }

  @Test
  fun `a status file over the size cap is refused`() {
    val padded = TestStatus.json("test-revocation-1").put("padding", "x".repeat(RULES.statusMaxBytes))

    assertEquals(ToolRejection.STATUS, refused(padded))
  }

  @Test
  fun `a field this host does not know is ignored, so an older host still reads a newer file`() {
    TestStatus.parsed(TestStatus.json("test-revocation-1").put("pausedRoutes", JSONArray()))
  }

  @Test
  fun `the baked-in status parses`() {
    ToolStatus.baked(RULES)
  }
}
