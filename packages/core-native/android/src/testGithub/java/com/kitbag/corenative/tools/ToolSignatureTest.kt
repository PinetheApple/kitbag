package com.kitbag.corenative.tools

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

class ToolSignatureTest {
  private val shape = "signature must be { alg: ${RULES.signatureAlg}, keyId }"
  private val noKeyId = "signature has no keyId"
  private val otherAlg = JSONObject().put("alg", "RS256").put("keyId", KEY_ID)
  private val badKeyId = JSONObject().put("alg", RULES.signatureAlg).put("keyId", "Not A Key")

  private fun status(signature: JSONObject) =
    rejectedWith { ToolStatusParser(RULES).parse(TestStatus.json(KEY_ID).put(RULES.statusSignatureField, signature).toString().toByteArray()) }

  private fun index(signature: JSONObject) = rejectedWith {
    val bytes = JSONObject().put("signature", signature).toString().toByteArray()
    ToolIndexVerifier(RULES, TestPins.ring(), TestIndex.HOST_VERSION_CODE).verify(SignedToolIndex(bytes, ByteArray(0)))
  }

  private fun manifest(signature: JSONObject) =
    rejectedWith { ToolManifestParser(RULES).signingKeyId(JSONObject().put("signature", signature)) }

  @Test
  fun `a well-formed signature yields its keyId`() {
    val signature = JSONObject().put("alg", RULES.signatureAlg).put("keyId", KEY_ID)

    assertEquals(KEY_ID, ToolManifestParser(RULES).signingKeyId(JSONObject().put("signature", signature)))
  }

  @Test
  fun `the index and status name the wrong part of a bad signature`() {
    assertEquals("${RULES.indexFile} $shape", index(otherAlg)?.message)
    assertEquals("${RULES.indexFile} $noKeyId", index(badKeyId)?.message)
    assertEquals(ToolRejection.INDEX, index(badKeyId)?.rejection)
    assertEquals("the tool status file $shape", status(otherAlg)?.message)
    assertEquals("the tool status file $noKeyId", status(badKeyId)?.message)
    assertEquals(ToolRejection.STATUS, status(badKeyId)?.rejection)
  }

  @Test
  fun `the manifest gives one shape message for any bad signature`() {
    for (signature in listOf(otherAlg, badKeyId)) {
      assertEquals(shape, manifest(signature)?.message)
      assertEquals(ToolRejection.MANIFEST, manifest(signature)?.rejection)
    }
  }

  private companion object {
    const val KEY_ID = "test-revocation-1"
  }
}
