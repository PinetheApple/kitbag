package com.kitbag.corenative.tools

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.json.JSONObject
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.UnknownHostException

class ToolStatusCheckerTest {
  private class CountingStream(bytes: ByteArray) : InputStream() {
    private val source = ByteArrayInputStream(bytes)
    var read = 0

    override fun read(): Int = source.read().also { if (it >= 0) read++ }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int =
      source.read(buffer, offset, length).also { if (it > 0) read += it }
  }

  private val revocation = TestToolKey.generate("revocation-1")
  private val forger = TestToolKey.generate("forger")
  private val tools = TestToolKey.generate("tools-1")
  private val store = MemoryStatusStore()
  private val trust = ToolTrust(
    TestPins.json(TestStatus.revocation(revocation), TestPins.tool(tools, TestPins.CURRENT)),
    RULES,
    TestStatus.parsed(TestStatus.json(revocation.keyId, TestStatus.EARLIER)),
    store,
  ) { TestStatus.ms(TestStatus.LATER) }
  private var downloadsOn = true
  private val statusUrl = latest(RULES.statusFile)
  private val sigUrl = latest(RULES.statusSigFile)
  private val indexUrl = latest(RULES.indexFile)
  private val indexSigUrl = latest(RULES.indexSigFile)

  private fun latest(asset: String) =
    "https://${RULES.releaseHost}/${RULES.releaseRepo}/${RULES.releaseLatestDownloadPath}/$asset"

  private fun pausing(issuedAt: String) =
    TestStatus.signed(revocation, TestStatus.json(revocation.keyId, issuedAt, disabledTools = listOf(TestTool.ID)))

  private fun pausingNothing(issuedAt: String, signer: TestToolKey = revocation) =
    TestStatus.signed(signer, TestStatus.json(revocation.keyId, issuedAt))

  private fun releasedAs(
    versionCode: Long,
    versionName: String = NEWER_NAME,
    signer: TestToolKey = tools,
    padding: Int = 0,
  ): SignedToolIndex {
    val json = TestIndex.json(signer).put("host", JSONObject().put("versionName", versionName).put("versionCode", versionCode))
    if (padding > 0) json.put(PADDING, PADDING_CHAR.repeat(padding))
    return TestIndex.signed(signer, json)
  }

  private fun serving(
    status: () -> FakeResponse,
    signature: () -> FakeResponse,
    index: () -> FakeResponse = ::notFound,
    indexSignature: () -> FakeResponse = ::notFound,
  ) = FakeConnector { url ->
    when (url.toString()) {
      statusUrl -> status()
      sigUrl -> signature()
      indexUrl -> index()
      indexSigUrl -> indexSignature()
      else -> notFound()
    }
  }

  private fun serving(signed: SignedToolStatus, index: SignedToolIndex? = null) =
    serving(
      { FakeResponse(body = signed.bytes) },
      { FakeResponse(body = signed.signature) },
      index?.let { { FakeResponse(body = it.bytes) } } ?: ::notFound,
      index?.let { { FakeResponse(body = it.signature) } } ?: ::notFound,
    )

  private fun notFound() = FakeResponse(HttpURLConnection.HTTP_NOT_FOUND)

  private fun result(connector: ToolConnector): ToolStatusResult =
    ToolStatusChecker(RULES, ToolDownloader(connector), trust, TestIndex.HOST_VERSION_CODE) { downloadsOn }.check()

  private fun check(connector: ToolConnector): ToolStatusCheck = result(connector).outcome

  private fun pausedInCatalogue(): Boolean {
    val installed = InstalledToolState(TestTool.ID, null, 0, null, null, keyRevoked = false)
    return ToolLifecycles(trust) { false }.of(installed, null)?.lifecycle == ToolLifecycle.PAUSED_BY_KITBAG
  }

  @Test
  fun `fetches the status and its signature from the latest release, and the next catalogue read applies it`() {
    val connector = serving(pausing(TestStatus.ISSUED_AT), releasedAs(TestIndex.HOST_VERSION_CODE))
    assertFalse(pausedInCatalogue())

    assertEquals(ToolStatusCheck.ACCEPTED, check(connector))

    assertEquals(listOf(statusUrl, sigUrl, indexUrl, indexSigUrl), connector.opened.map { it.toString() })
    assertTrue(pausedInCatalogue())
    assertNotNull(store.saved)
  }

  @Test
  fun `the status it already holds is unchanged`() {
    val connector = serving(pausing(TestStatus.ISSUED_AT))
    check(connector)

    assertEquals(ToolStatusCheck.UNCHANGED, check(connector))
    assertTrue(pausedInCatalogue())
  }

  @Test
  fun `a correctly signed status older than the accepted one is unchanged and changes nothing`() {
    check(serving(pausing(TestStatus.LATER)))
    val kept = store.saved

    assertEquals(ToolStatusCheck.UNCHANGED, check(serving(pausingNothing(TestStatus.ISSUED_AT))))

    assertTrue(pausedInCatalogue())
    assertSame(kept, store.saved)
  }

  @Test
  fun `a different status issued at the same time as the accepted one is unchanged and changes nothing`() {
    check(serving(pausing(TestStatus.ISSUED_AT)))
    val kept = store.saved

    assertEquals(ToolStatusCheck.UNCHANGED, check(serving(pausingNothing(TestStatus.ISSUED_AT))))

    assertTrue(pausedInCatalogue())
    assertSame(kept, store.saved)
  }

  @Test
  fun `a redirect off https, or too many redirects, is rejected`() {
    val toHttp = FakeConnector { FakeResponse(HttpURLConnection.HTTP_MOVED_TEMP, location = "http://${RULES.releaseHost}/status") }
    val looping = FakeConnector { FakeResponse(HttpURLConnection.HTTP_MOVED_TEMP, location = "/again") }

    assertEquals(ToolStatusCheck.REJECTED, check(toHttp))
    assertEquals(ToolStatusCheck.REJECTED, check(looping))
    assertNull(store.saved)
  }

  @Test
  fun `a status over the size cap is rejected without reading past it, and its signature is never fetched`() {
    val over = ByteArray(RULES.statusMaxBytes + 1)
    val declared = CountingStream(over)
    val undeclared = CountingStream(ByteArray(RULES.statusMaxBytes * OVERSIZE))
    val sig = { FakeResponse(body = ByteArray(1)) }
    val declaring = serving({ FakeResponse(body = over, stream = { declared }) }, sig)
    val streaming = serving({ FakeResponse(contentLength = UNDECLARED, stream = { undeclared }) }, sig)

    assertEquals(ToolStatusCheck.REJECTED, check(declaring))
    assertEquals(ToolStatusCheck.REJECTED, check(streaming))

    assertEquals(0, declared.read)
    assertTrue(undeclared.read <= RULES.statusMaxBytes + 1)
    assertEquals(listOf(statusUrl, indexUrl), declaring.opened.map { it.toString() })
    assertEquals(listOf(statusUrl, indexUrl), streaming.opened.map { it.toString() })
    assertNull(store.saved)
  }

  @Test
  fun `a signature over its cap is rejected without reading past it, and the current status stays`() {
    val signed = pausing(TestStatus.ISSUED_AT)
    val signature = CountingStream(signed.signature + ByteArray(RULES.statusSigMaxBytes * OVERSIZE))
    val connector = serving(
      { FakeResponse(body = signed.bytes) },
      { FakeResponse(contentLength = UNDECLARED, stream = { signature }) },
    )

    assertEquals(ToolStatusCheck.REJECTED, check(connector))

    assertTrue(signature.read <= RULES.statusSigMaxBytes + 1)
    assertFalse(pausedInCatalogue())
    assertNull(store.saved)
  }

  @Test
  fun `a status that fails its signature leaves the accepted one in force`() {
    check(serving(pausing(TestStatus.ISSUED_AT)))
    val kept = store.saved

    assertEquals(ToolStatusCheck.REJECTED, check(serving(pausingNothing(TestStatus.LATER, signer = forger))))

    assertTrue(pausedInCatalogue())
    assertSame(kept, store.saved)
  }

  @Test
  fun `no connection, a missing file, a server error or a cut-off body is offline`() {
    val signed = pausing(TestStatus.ISSUED_AT)
    val failures = listOf(
      FakeConnector { FakeResponse(connectError = UnknownHostException(RULES.releaseHost)) },
      FakeConnector { FakeResponse(HttpURLConnection.HTTP_NOT_FOUND) },
      FakeConnector { FakeResponse(HttpURLConnection.HTTP_UNAVAILABLE) },
      serving(
        { FakeResponse(body = signed.bytes, stream = { ByteArrayInputStream(signed.bytes, 0, signed.bytes.size / 2) }) },
        { FakeResponse(body = signed.signature) },
      ),
    )

    for (connector in failures) assertEquals(ToolStatusCheck.OFFLINE, check(connector))
    assertNull(store.saved)
  }

  @Test
  fun `with downloads off it opens nothing`() {
    downloadsOn = false
    val connector = serving(pausing(TestStatus.ISSUED_AT))

    assertEquals(ToolRejection.DOWNLOADS_OFF, rejectedWith { check(connector) }?.rejection)
    assertTrue(connector.opened.isEmpty())
  }

  @Test
  fun `a newer release's signed index, read from the latest release after the status, names the newer Kitbag`() {
    val connector = serving(pausing(TestStatus.ISSUED_AT), releasedAs(TestIndex.HOST_VERSION_CODE + 1))

    val checked = result(connector)

    assertEquals(ToolStatusCheck.ACCEPTED, checked.outcome)
    assertEquals(NEWER_NAME, checked.newerKitbag)
    assertEquals(listOf(statusUrl, sigUrl, indexUrl, indexSigUrl), connector.opened.map { it.toString() })
  }

  @Test
  fun `an index larger than a status file but within the index cap is read and names the newer Kitbag`() {
    val large = releasedAs(TestIndex.HOST_VERSION_CODE + 1, padding = RULES.statusMaxBytes)
    assertTrue(large.bytes.size in RULES.statusMaxBytes + 1..RULES.indexMaxBytes)

    val checked = result(serving(pausing(TestStatus.ISSUED_AT), large))

    assertEquals(ToolStatusCheck.ACCEPTED, checked.outcome)
    assertEquals(NEWER_NAME, checked.newerKitbag)
  }

  @Test
  fun `an index for this release or an older one names no newer Kitbag`() {
    for (versionCode in listOf(TestIndex.HOST_VERSION_CODE, TestIndex.HOST_VERSION_CODE - 1)) {
      val checked = result(serving(pausing(TestStatus.ISSUED_AT), releasedAs(versionCode)))

      assertNull(checked.newerKitbag)
    }
  }

  @Test
  fun `an index that fails its signature, or is signed by an unpinned key, names nothing and leaves the status outcome`() {
    val newer = releasedAs(TestIndex.HOST_VERSION_CODE + 1)
    val forged = SignedToolIndex(newer.bytes, forger.sign(newer.bytes))
    val unpinned = releasedAs(TestIndex.HOST_VERSION_CODE + 1, signer = forger)

    for ((issuedAt, index) in listOf(TestStatus.ISSUED_AT to forged, TestStatus.LATER to unpinned)) {
      val checked = result(serving(pausing(issuedAt), index))

      assertEquals(ToolStatusCheck.ACCEPTED, checked.outcome)
      assertNull(checked.newerKitbag)
    }
  }

  @Test
  fun `an index signed by a tool key the accepted status revokes names nothing`() {
    val revoking = TestStatus.signed(revocation, TestStatus.json(revocation.keyId, TestStatus.ISSUED_AT, revokedKeys = listOf(tools.keyId)))

    val checked = result(serving(revoking, releasedAs(TestIndex.HOST_VERSION_CODE + 1)))

    assertEquals(ToolStatusCheck.ACCEPTED, checked.outcome)
    assertNull(checked.newerKitbag)
  }

  @Test
  fun `an index or its signature over its cap names nothing, without reading past the cap, and leaves the status outcome`() {
    val newer = releasedAs(TestIndex.HOST_VERSION_CODE + 1)
    val index = CountingStream(newer.bytes + ByteArray(RULES.indexMaxBytes * OVERSIZE))
    val signature = CountingStream(newer.signature + ByteArray(RULES.indexSigMaxBytes * OVERSIZE))
    val status = pausing(TestStatus.ISSUED_AT)
    val bigIndex = serving(
      { FakeResponse(body = status.bytes) },
      { FakeResponse(body = status.signature) },
      { FakeResponse(contentLength = UNDECLARED, stream = { index }) },
      { FakeResponse(body = newer.signature) },
    )
    val bigSignature = serving(
      { FakeResponse(body = status.bytes) },
      { FakeResponse(body = status.signature) },
      { FakeResponse(body = newer.bytes) },
      { FakeResponse(contentLength = UNDECLARED, stream = { signature }) },
    )

    val first = result(bigIndex)
    val second = result(bigSignature)

    assertEquals(ToolStatusCheck.ACCEPTED, first.outcome)
    assertNull(first.newerKitbag)
    assertTrue(index.read <= RULES.indexMaxBytes + 1)
    assertFalse(bigIndex.opened.any { it.toString() == indexSigUrl })
    assertEquals(ToolStatusCheck.UNCHANGED, second.outcome)
    assertNull(second.newerKitbag)
    assertTrue(signature.read <= RULES.indexSigMaxBytes + 1)
  }

  @Test
  fun `a release with no signed index (404) names nothing and leaves the status outcome`() {
    val checked = result(serving(pausing(TestStatus.ISSUED_AT)))

    assertEquals(ToolStatusCheck.ACCEPTED, checked.outcome)
    assertNull(checked.newerKitbag)
  }

  @Test
  fun `a failed status read does not hide a newer Kitbag`() {
    val newer = releasedAs(TestIndex.HOST_VERSION_CODE + 1)
    val connector = serving(::notFound, ::notFound, { FakeResponse(body = newer.bytes) }, { FakeResponse(body = newer.signature) })

    val checked = result(connector)

    assertEquals(ToolStatusCheck.OFFLINE, checked.outcome)
    assertEquals(NEWER_NAME, checked.newerKitbag)
  }

  private companion object {
    const val OVERSIZE = 4
    const val UNDECLARED = -1L
    const val PADDING = "padding"
    const val PADDING_CHAR = "x"
    const val NEWER_NAME = "0.102.0"
  }
}
