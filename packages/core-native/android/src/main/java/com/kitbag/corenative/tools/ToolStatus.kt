package com.kitbag.corenative.tools

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.text.ParseException
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

internal class SignedToolStatus(val bytes: ByteArray, val signature: ByteArray)

internal class RevokedToolBuild(val id: String, val version: String, val manifestSha256: String)

internal class ToolStatus(
  val issuedAtMs: Long,
  val signerKeyId: String,
  val revokedKeys: Set<String>,
  val revokedTools: List<RevokedToolBuild>,
  val disabledTools: Set<String>,
) {
  fun revokes(id: String, version: String, manifestSha256: String): Boolean =
    revokedTools.any { it.id == id && it.version == version && it.manifestSha256 == manifestSha256 }

  fun pauses(id: String): Boolean = id in disabledTools

  companion object {
    fun baked(rules: ToolBundleRules): ToolStatus =
      ToolStatusParser(rules).parse(BAKED_TOOL_STATUS_JSON.toByteArray(Charsets.UTF_8))
  }
}

internal class ToolStatusParser(private val rules: ToolBundleRules) {
  fun parse(bytes: ByteArray): ToolStatus {
    if (bytes.size > rules.statusMaxBytes) fail("is larger than ${rules.statusMaxBytes} bytes")
    val json = try {
      JSONObject(String(bytes, Charsets.UTF_8))
    } catch (error: JSONException) {
      fail("is not a JSON object")
    }
    if (json.opt(rules.statusSchemaField) != rules.statusSchemaVersion) fail("is not schema ${rules.statusSchemaVersion}")
    return ToolStatus(
      issuedAtMs = issuedAt(json.opt(rules.statusIssuedAtField)) ?: fail("has no UTC ${rules.statusIssuedAtField}"),
      signerKeyId = signingKeyId(json.opt(rules.statusSignatureField)),
      revokedKeys = list(json, rules.statusRevokedKeysField) { text(it, rules.keyId) }.toSet(),
      revokedTools = list(json, rules.statusRevokedToolsField, ::revokedTool),
      disabledTools = list(json, rules.statusDisabledToolsField) { text(it, rules.id) }.toSet(),
    )
  }

  private fun signingKeyId(value: Any?): String {
    val signature = value as? JSONObject
    if (signature == null || signature.opt(ALG) != rules.signatureAlg) fail("signature must be { alg: ${rules.signatureAlg}, keyId }")
    return text(signature.opt(KEY_ID), rules.keyId) ?: fail("signature has no keyId")
  }

  private fun revokedTool(value: Any?): RevokedToolBuild? {
    val fields = value as? JSONObject ?: return null
    return RevokedToolBuild(
      id = text(fields.opt(rules.revokedToolIdField), rules.id) ?: return null,
      version = text(fields.opt(rules.revokedToolVersionField), rules.semver) ?: return null,
      manifestSha256 = text(fields.opt(rules.revokedToolManifestSha256Field), rules.sha256) ?: return null,
    )
  }

  private fun <T> list(json: JSONObject, field: String, item: (Any?) -> T?): List<T> {
    val array = json.opt(field) as? JSONArray ?: fail("has no $field list")
    return (0 until array.length()).map { item(array.opt(it)) ?: fail("$field entry $it is malformed") }
  }

  private fun text(value: Any?, pattern: Regex): String? = (value as? String)?.takeIf(pattern::matches)

  private fun issuedAt(value: Any?): Long? {
    val text = (value as? String)?.takeIf(rules.statusIssuedAt::matches) ?: return null
    val format = SimpleDateFormat(ISSUED_AT_FORMAT, Locale.ROOT).apply {
      timeZone = TimeZone.getTimeZone(UTC)
      isLenient = false
    }
    return try {
      format.parse(text)?.time
    } catch (error: ParseException) {
      null
    }
  }

  private fun fail(problem: String): Nothing = reject(ToolRejection.STATUS, "the tool status file $problem")

  private companion object {
    const val ISSUED_AT_FORMAT = "yyyy-MM-dd'T'HH:mm:ss'Z'"
    const val UTC = "UTC"
    const val ALG = "alg"
    const val KEY_ID = "keyId"
  }
}

internal class ToolStatusVerifier(private val rules: ToolBundleRules, private val keys: ToolKeyRing) {
  fun verify(signed: SignedToolStatus): ToolStatus {
    val status = ToolStatusParser(rules).parse(signed.bytes)
    val keyId = status.signerKeyId
    if (keyId in status.revokedKeys) untrusted("$keyId, which it revokes itself")
    val key = keys.revocationSigner(keyId) ?: untrusted("$keyId, not a pinned, unrevoked revocation key")
    if (!keys.verify(signed.bytes, signed.signature, key)) {
      reject(ToolRejection.SIGNATURE, "the tool status file does not verify with $keyId")
    }
    return status
  }

  private fun untrusted(signer: String): Nothing = reject(ToolRejection.UNTRUSTED_KEY, "the tool status file is signed by $signer")
}
