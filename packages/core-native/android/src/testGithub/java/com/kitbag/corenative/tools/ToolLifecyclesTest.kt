package com.kitbag.corenative.tools

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class ToolLifecyclesTest {
  private val key = TestToolKey.generate("lifecycles")
  private val ring = TestPins.ring(TestPins.tool(key, TestPins.CURRENT))
  private val v1 = TestTool.signed(key)
  private val v2 = TestTool.signed(key, TestTool.manifest(key.keyId).put("version", TestTool.NEWER_VERSION))
  private val older = TestTool.signed(key, TestTool.manifest(key.keyId).put("version", TestTool.OLDER_VERSION))
  private val sound = installedState(v1, problem = null)
  private val incompatible = installedState(v1, ToolRejection.INCOMPATIBLE)
  private val broken = InstalledToolState(TestTool.ID, null, v1.size.toLong(), ToolRejection.SIGNATURE, null, keyRevoked = false)
  private val keyRevoked = installedState(v1, ToolRejection.UNTRUSTED_KEY, keyRevoked = true)

  private fun installedState(kbt: ByteArray, problem: ToolRejection?, keyRevoked: Boolean = false): InstalledToolState {
    val tool = ToolVerifier(RULES, ring, null).verify(kbt, TestTool.ID, ToolKeyUse.LOAD)
    return InstalledToolState(TestTool.ID, tool.manifestSha256, kbt.size.toLong(), problem, tool.manifest, keyRevoked)
  }

  private fun index(vararg entries: JSONObject): ToolIndex =
    ToolIndexVerifier(RULES, ring, TestIndex.HOST_VERSION_CODE).verify(TestIndex.of(key, *entries))

  private fun withdrawing(vararg builds: ByteArray): (RevokedToolBuild) -> Boolean {
    val shas = builds.map(TestIndex::manifestSha).toSet()
    return { it.id == TestTool.ID && it.manifestSha256 in shas }
  }

  private fun lifecycles(
    paused: Set<String> = emptySet(),
    revoked: (RevokedToolBuild) -> Boolean = { false },
    stopped: Set<String> = emptySet(),
  ) = ToolLifecycles(FixedTrust(ring, paused, revoked)) { it in stopped }

  @Test
  fun `a sound install has no lifecycle state`() {
    assertNull(lifecycles().of(sound, index(TestIndex.entry(v1))))
  }

  @Test
  fun `a paused tool is paused by Kitbag even when it also needs an update, stopped or was withdrawn`() {
    val everything = lifecycles(setOf(TestTool.ID), withdrawing(v1), setOf(TestTool.ID))

    assertEquals(ToolLifecycle.PAUSED_BY_KITBAG, everything.of(incompatible, null)?.lifecycle)
  }

  @Test
  fun `an incompatible install needs an update before it counts as stopped or withdrawn`() {
    val state = lifecycles(revoked = withdrawing(v1), stopped = setOf(TestTool.ID)).of(incompatible, null)

    assertEquals(ToolLifecycle.NEEDS_UPDATE, state?.lifecycle)
  }

  @Test
  fun `a tool the breaker stopped at this start is stopped before it counts as withdrawn`() {
    val state = lifecycles(revoked = withdrawing(v1), stopped = setOf(TestTool.ID)).of(sound, null)

    assertEquals(ToolLifecycle.STOPPED, state?.lifecycle)
  }

  @Test
  fun `a withdrawn build has a replacement only when the index lists another build that is not withdrawn`() {
    val withdrawn = lifecycles(revoked = withdrawing(v1))
    val replaced = mapOf(
      null to false,
      index(TestIndex.entry(v1)) to false,
      index(TestIndex.entry(older, TestTool.OLDER_VERSION)) to false,
      index(TestIndex.entry(v2, TestTool.NEWER_VERSION)) to true,
    )

    for ((listed, expected) in replaced) {
      val state = withdrawn.of(sound, listed)
      assertEquals(ToolLifecycle.WITHDRAWN, state?.lifecycle)
      assertEquals(listed?.tools?.map { it.version }.toString(), expected, state?.replacementAvailable)
    }
    val bothWithdrawn = lifecycles(revoked = withdrawing(v1, v2)).of(sound, index(TestIndex.entry(v2, TestTool.NEWER_VERSION)))
    assertFalse(bothWithdrawn!!.replacementAvailable)
  }

  @Test
  fun `a build whose signer was revoked is withdrawn, replaced only by a newer build in the index`() {
    for ((listed, expected) in mapOf(null to false, index(TestIndex.entry(v2, TestTool.NEWER_VERSION)) to true)) {
      val state = lifecycles().of(keyRevoked, listed)

      assertEquals(ToolLifecycle.WITHDRAWN, state?.lifecycle)
      assertEquals(expected, state?.replacementAvailable)
    }
  }

  @Test
  fun `an install that failed its check carries only the states that go by tool id`() {
    assertNull(lifecycles(revoked = { true }).of(broken, null))
    assertEquals(ToolLifecycle.STOPPED, lifecycles(stopped = setOf(TestTool.ID)).of(broken, null)?.lifecycle)
    assertEquals(ToolLifecycle.PAUSED_BY_KITBAG, lifecycles(paused = setOf(TestTool.ID)).of(broken, null)?.lifecycle)
  }
}
