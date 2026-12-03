package com.kitbag.corenative.tools

import com.kitbag.corenative.library.JsonStateFile
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.io.IOException
import java.nio.file.Files

class InstalledToolLoaderTest {
  private class HandedOff(val toolId: String, val bytecode: ByteArray, val bytecodeVersion: Int)

  private class RecordingMarkers : ToolLoadMarking {
    val marked = mutableSetOf<String>()
    val stopped = mutableSetOf<String>()
    var endFailure: IOException? = null

    override fun isStopped(id: String) = id in stopped

    override fun markLoading(id: String) {
      marked += id
    }

    override fun markEnded(id: String) {
      endFailure?.let { throw it }
      marked -= id
    }
  }

  private class RecordingHandOff(private val markers: RecordingMarkers) : BytecodeHandOff {
    val handedOff = mutableListOf<HandedOff>()
    val dropped = mutableListOf<String>()
    val markedAtHandOff = mutableListOf<Set<String>>()
    var refusal: RuntimeException? = null

    override fun handOff(toolId: String, bytecode: ByteArray, bytecodeVersion: Int) {
      markedAtHandOff += markers.marked.toSet()
      refusal?.let { throw it }
      handedOff += HandedOff(toolId, bytecode, bytecodeVersion)
    }

    override fun drop(toolId: String): Boolean {
      dropped += toolId
      return true
    }
  }

  private val root: File = Files.createTempDirectory("kitbag-tools").toFile().apply { deleteOnExit() }
  private val installed = InstalledTools(root, RULES)
  private val key = TestToolKey.generate("loader")
  private val revocation = TestToolKey.generate("revocation-1")
  private val markers = RecordingMarkers()
  private val native = RecordingHandOff(markers)

  private fun loader(
    baked: ToolStatus = status(),
    marking: ToolLoadMarking = markers,
    index: ToolIndex? = null,
  ): InstalledToolLoader {
    val pins = TestPins.json(TestStatus.revocation(revocation), TestPins.tool(key, TestPins.RETIRED))
    val trust = ToolTrust(pins, RULES, baked, MemoryStatusStore())
    return InstalledToolLoader(installed, RULES, trust, TestTool.compatibility(), native, marking) { index }
  }

  private fun indexOf(kbt: ByteArray, version: String): ToolIndex =
    ToolIndexVerifier(RULES, TestPins.ring(TestPins.tool(key, TestPins.CURRENT)), TestIndex.HOST_VERSION_CODE)
      .verify(TestIndex.of(key, TestIndex.entry(kbt, version)))

  private val loader = loader()

  private fun stoppedOnDisk(): ToolLoadMarkers {
    val file = File(installed.toolsDir.apply { mkdirs() }, MARKER_FILE)
    file.writeText("""{"loading":["${TestTool.ID}"],"deaths":{"${TestTool.ID}":1}}""")
    return ToolLoadMarkers(JsonStateFile(file, "test") { _, _ -> }) { RULES.id.matches(it) }
  }

  private fun status(
    revokedKeys: List<String> = emptyList(),
    revokedTools: List<RevokedToolBuild> = emptyList(),
    disabledTools: List<String> = emptyList(),
  ) = TestStatus.parsed(
    TestStatus.json(revocation.keyId, revokedKeys = revokedKeys, revokedTools = revokedTools, disabledTools = disabledTools),
  )

  private fun build(manifestSha256: String) = RevokedToolBuild(TestTool.ID, TestTool.VERSION, manifestSha256)

  private fun installedSha(): String = TestTool.sha256(TestTool.manifest(key.keyId).toString().toByteArray())

  private fun install(kbt: ByteArray) {
    installed.kbtFile(TestTool.ID).apply { parentFile!!.mkdirs() }.writeBytes(kbt)
  }

  private fun tampered(): ByteArray {
    val bytes = TestTool.manifest(key.keyId).toString().toByteArray()
    val swapped = listOf(ZipItem(RULES.entryFile, "swapped".toByteArray()), TestTool.files()[1])
    return TestTool.kbt(bytes, key.sign(bytes), swapped)
  }

  @Test
  fun `a verified installed tool hands its bytecode and manifest version to native once`() {
    install(TestTool.signed(key))

    loader.load(TestTool.ID)

    assertEquals(1, native.handedOff.size)
    assertEquals(TestTool.ID, native.handedOff[0].toolId)
    assertArrayEquals(TestTool.BYTECODE, native.handedOff[0].bytecode)
    assertEquals(TestTool.BYTECODE_VERSION, native.handedOff[0].bytecodeVersion)
    assertTrue(native.dropped.isEmpty())
  }

  @Test
  fun `a tool is marked as loading before its bytecode is handed off, and stays marked`() {
    install(TestTool.signed(key))

    loader.load(TestTool.ID)

    assertEquals(listOf(setOf(TestTool.ID)), native.markedAtHandOff)
    assertEquals(setOf(TestTool.ID), markers.marked)
  }

  @Test
  fun `a tool that fails verification is never left marked`() {
    install(tampered())

    rejectedWith { loader.load(TestTool.ID) }

    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `a tool stopped at this start is refused before anything is handed off`() {
    install(TestTool.signed(key))
    markers.stopped += TestTool.ID

    assertEquals(ToolRejection.STOPPED, rejectedWith { loader.load(TestTool.ID) }?.rejection)
    assertTrue(native.handedOff.isEmpty())
    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `a stopped tool loads again once its deaths are forgotten`() {
    install(TestTool.signed(key))
    val onDisk = stoppedOnDisk()
    val stopping = loader(marking = onDisk)

    assertEquals(ToolRejection.STOPPED, rejectedWith { stopping.load(TestTool.ID) }?.rejection)
    onDisk.forget(TestTool.ID)
    stopping.load(TestTool.ID)

    assertEquals(1, native.handedOff.size)
  }

  @Test
  fun `a failure to end the mark never hides why the load failed`() {
    install(tampered())
    val endFailure = IOException("disk full")
    markers.endFailure = endFailure

    val rejected = rejectedWith { loader.load(TestTool.ID) }

    assertEquals(ToolRejection.FILES, rejected?.rejection)
    assertEquals(listOf<Throwable>(endFailure), rejected?.suppressed?.toList())
  }

  @Test
  fun `a tool that is not installed hands nothing off and drops any earlier bundle`() {
    assertEquals(ToolRejection.NOT_INSTALLED, rejectedWith { loader.load(TestTool.ID) }?.rejection)
    assertTrue(native.handedOff.isEmpty())
    assertEquals(listOf(TestTool.ID), native.dropped)
  }

  @Test
  fun `an id that is not a tool id never becomes a path`() {
    for (id in listOf("../sample", "sample/../../x", "", "Sample")) {
      assertEquals(id, ToolRejection.BAD_ID, rejectedWith { loader.load(id) }?.rejection)
    }
    assertTrue(native.handedOff.isEmpty())
    assertTrue(native.dropped.isEmpty())
  }

  @Test
  fun `a tampered installed tool hands nothing off and drops any earlier bundle`() {
    install(tampered())

    assertEquals(ToolRejection.FILES, rejectedWith { loader.load(TestTool.ID) }?.rejection)
    assertTrue(native.handedOff.isEmpty())
    assertEquals(listOf(TestTool.ID), native.dropped)
  }

  @Test
  fun `a native refusal of the bytes is a handoff failure, not a verifier one`() {
    install(TestTool.signed(key))
    native.refusal = IllegalStateException("too many tools awaiting evaluation")

    assertEquals(ToolRejection.HANDOFF, rejectedWith { loader.load(TestTool.ID) }?.rejection)
    assertEquals(listOf(TestTool.ID), native.dropped)
    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `a withdrawn build with no replacement in the index still loads`() {
    val kbt = TestTool.signed(key)
    install(kbt)
    val withdrawn = status(revokedTools = listOf(build(installedSha())))

    for (index in listOf(null, indexOf(kbt, TestTool.VERSION))) loader(withdrawn, index = index).load(TestTool.ID)

    assertEquals(2, native.handedOff.size)
  }

  @Test
  fun `a withdrawn build is refused at load once the index has a replacement`() {
    install(TestTool.signed(key))
    val replacement = TestTool.signed(key, TestTool.manifest(key.keyId).put("version", TestTool.NEWER_VERSION))
    val index = indexOf(replacement, TestTool.NEWER_VERSION)
    val withdrawn = loader(status(revokedTools = listOf(build(installedSha()))), index = index)

    assertEquals(ToolRejection.WITHDRAWN, rejectedWith { withdrawn.load(TestTool.ID) }?.rejection)
    assertTrue(native.handedOff.isEmpty())
    assertEquals(listOf(TestTool.ID), native.dropped)
    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `a withdrawn build still loads when the index lists only an older build`() {
    install(TestTool.signed(key))
    val older = TestTool.signed(key, TestTool.manifest(key.keyId).put("version", TestTool.OLDER_VERSION))
    val withdrawn = loader(status(revokedTools = listOf(build(installedSha()))), index = indexOf(older, TestTool.OLDER_VERSION))

    withdrawn.load(TestTool.ID)

    assertEquals(1, native.handedOff.size)
  }

  @Test
  fun `a tool the status file pauses is refused at load, whatever its version`() {
    val paused = loader(status(disabledTools = listOf(TestTool.ID)))
    for (version in listOf(TestTool.VERSION, TestTool.NEWER_VERSION)) {
      install(TestTool.signed(key, TestTool.manifest(key.keyId).put("version", version)))

      assertEquals(version, ToolRejection.PAUSED, rejectedWith { paused.load(TestTool.ID) }?.rejection)
    }
    assertTrue(native.handedOff.isEmpty())
    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `an installed build for another runtime is refused at load as incompatible`() {
    for ((field, manifest) in TestTool.manifestsForOtherRuntimes(key.keyId)) {
      install(TestTool.signed(key, manifest))

      assertEquals(field, ToolRejection.INCOMPATIBLE, rejectedWith { loader.load(TestTool.ID) }?.rejection)
    }
    assertTrue(native.handedOff.isEmpty())
    assertTrue(markers.marked.isEmpty())
  }

  @Test
  fun `revoking another build of the same version leaves this build loading`() {
    install(TestTool.signed(key))

    loader(status(revokedTools = listOf(build("0".repeat(64))))).load(TestTool.ID)

    assertEquals(1, native.handedOff.size)
  }

  @Test
  fun `a tool signed by a key the baked-in status revokes is not loaded`() {
    install(TestTool.signed(key))

    val revoked = loader(status(revokedKeys = listOf(key.keyId)))

    assertEquals(ToolRejection.UNTRUSTED_KEY, rejectedWith { revoked.load(TestTool.ID) }?.rejection)
    assertTrue(native.handedOff.isEmpty())
  }

  private companion object {
    const val MARKER_FILE = ".loading.json"
  }
}
