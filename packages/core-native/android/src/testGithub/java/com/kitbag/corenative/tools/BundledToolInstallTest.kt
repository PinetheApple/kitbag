package com.kitbag.corenative.tools

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileNotFoundException
import java.net.HttpURLConnection
import java.nio.file.Files

class BundledToolInstallTest {
  private val root: File = Files.createTempDirectory("kitbag-bundled").toFile().apply { deleteOnExit() }
  private val installed = InstalledTools(root, RULES)
  private val key = TestToolKey.generate("bundled")
  private val other = TestToolKey.generate("other")
  private val ring = TestPins.ring(TestPins.tool(key, TestPins.CURRENT))
  private val state = stateIn(installed)
  private val connector = FakeConnector { FakeResponse(status = HttpURLConnection.HTTP_NOT_FOUND) }
  private val v1 = TestTool.signed(key)
  private val reads = mutableListOf<Pair<String, Long>>()

  private fun installer(
    index: SignedToolIndex?,
    copies: Map<String, ByteArray> = emptyMap(),
    space: ToolSpace = ToolSpace { Long.MAX_VALUE },
    trust: ToolTrustState = FixedTrust(ring),
  ) = ToolInstaller(
    installed = installed,
    rules = RULES,
    trust = trust,
    index = ToolIndexSource { index },
    hostVersionCode = TestIndex.HOST_VERSION_CODE,
    hostRuntime = TestTool.RUNTIME,
    state = state,
    downloader = ToolDownloader(connector),
    bundled = ToolBundleSource { asset, maxBytes ->
      reads += asset to maxBytes
      copies[asset]
    },
    space = space,
  )

  private fun bundling(
    copy: ByteArray,
    listed: ByteArray = copy,
    space: ToolSpace = ToolSpace { Long.MAX_VALUE },
    trust: ToolTrustState = FixedTrust(ring),
  ) = installer(TestIndex.of(key, TestIndex.entry(listed)), mapOf(TestIndex.asset() to copy), space, trust)

  private fun refusal(installer: ToolInstaller): ToolRejection? =
    rejectedWith { installer.installBundled(TestTool.ID) }?.rejection

  private fun installedBytes(): ByteArray? = installed.kbtFile(TestTool.ID).takeIf { it.isFile }?.readBytes()

  private fun nothingInstalled() {
    assertNull(installedBytes())
    assertNull(state.highWaterMarks()?.get(TestTool.ID))
    assertTrue(installed.stagingDir.listFiles().isNullOrEmpty())
  }

  @Test
  fun `installs the bundled copy with tool downloads not on, without a request`() {
    for (downloads in listOf(ToolDownloads.UNASKED, ToolDownloads.OFF)) {
      state.setDownloads(downloads) { emptyMap() }

      bundling(v1).installBundled(TestTool.ID)

      assertArrayEquals(v1, installedBytes())
      assertEquals(TestTool.VERSION, state.highWater(TestTool.ID)?.version)
      assertEquals(TestIndex.manifestSha(v1), state.highWater(TestTool.ID)?.manifestSha256)
      assertTrue(connector.opened.isEmpty())
      assertTrue(installed.stagingDir.listFiles().isNullOrEmpty())
    }
  }

  @Test
  fun `reads the copy the embedded index names, capped at its indexed size`() {
    bundling(v1).installBundled(TestTool.ID)

    assertEquals(listOf(TestIndex.asset() to v1.size.toLong()), reads)
  }

  @Test
  fun `a build that carries no copy is not bundled and installs nothing`() {
    assertEquals(ToolRejection.NOT_BUNDLED, refusal(installer(TestIndex.of(key, TestIndex.entry(v1)))))
    nothingInstalled()
  }

  @Test
  fun `a tool the embedded index does not list is not in the index`() {
    assertEquals(ToolRejection.NOT_IN_INDEX, refusal(installer(TestIndex.of(key), mapOf(TestIndex.asset() to v1))))
    nothingInstalled()
  }

  @Test
  fun `a build with no embedded index installs nothing`() {
    assertEquals(ToolRejection.INDEX, refusal(installer(null, mapOf(TestIndex.asset() to v1))))
    nothingInstalled()
  }

  @Test
  fun `an embedded index signed by an unpinned key installs nothing`() {
    val index = TestIndex.signed(other, TestIndex.json(other, TestIndex.entry(v1)))

    assertEquals(ToolRejection.UNTRUSTED_KEY, refusal(installer(index, mapOf(TestIndex.asset() to v1))))
    nothingInstalled()
  }

  @Test
  fun `a tampered copy is refused and the installed build kept`() {
    bundling(v1).installBundled(TestTool.ID)
    val tampered = v1.copyOf().also { it[it.size / 2] = (it[it.size / 2] + 1).toByte() }

    assertEquals(ToolRejection.NOT_AS_INDEXED, refusal(bundling(tampered, listed = v1)))
    assertArrayEquals(v1, installedBytes())
    assertTrue(installed.stagingDir.listFiles().isNullOrEmpty())
  }

  @Test
  fun `a copy whose manifest signature does not verify is refused though the signed index lists it`() {
    val manifest = TestTool.manifest(key.keyId).toString().toByteArray()
    val forged = TestTool.kbt(manifest, other.sign(manifest))

    assertEquals(ToolRejection.SIGNATURE, refusal(bundling(forged)))
    nothingInstalled()
  }

  @Test
  fun `a copy signed by an unpinned key is refused though the signed index lists it`() {
    assertEquals(ToolRejection.UNTRUSTED_KEY, refusal(bundling(TestTool.signed(other))))
    nothingInstalled()
  }

  @Test
  fun `a copy the tool status revokes is refused`() {
    val revoked = FixedTrust(ring, revoked = { it.manifestSha256 == TestIndex.manifestSha(v1) })

    assertEquals(ToolRejection.REVOKED, refusal(bundling(v1, trust = revoked)))
    nothingInstalled()
  }

  @Test
  fun `a copy older than the high-water mark is a rollback`() {
    state.raiseHighWater(TestTool.ID, HighWaterMark(TestTool.NEWER_VERSION, TestIndex.manifestSha(v1)))

    assertEquals(ToolRejection.ROLLBACK, refusal(bundling(v1)))
    assertNull(installedBytes())
    assertTrue(reads.isEmpty())
  }

  @Test
  fun `not enough space installs nothing`() {
    assertEquals(ToolRejection.NO_SPACE, refusal(bundling(v1, space = ToolSpace { v1.size - 1L })))
    nothingInstalled()
  }

  @Test
  fun `the asset source reads at most one byte past the cap, and an absent asset as none`() {
    val bytes = ByteArray(BIG_ASSET_BYTES) { it.toByte() }
    val source = AssetBundledToolSource { name ->
      if (name == TestIndex.asset()) ByteArrayInputStream(bytes) else throw FileNotFoundException(name)
    }

    assertArrayEquals(bytes, source.read(TestIndex.asset(), bytes.size.toLong()))
    assertArrayEquals(bytes.copyOf(SMALL_CAP + 1), source.read(TestIndex.asset(), SMALL_CAP.toLong()))
    assertNull(source.read("absent.kbt", bytes.size.toLong()))
  }

  private companion object {
    const val BIG_ASSET_BYTES = 200_000
    const val SMALL_CAP = 70_000
  }
}
