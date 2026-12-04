package com.kitbag.corenative.tools

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

internal class SignedToolIndex(val bytes: ByteArray, val signature: ByteArray)

internal fun interface ToolIndexSource {
  fun read(): SignedToolIndex?
}

internal class ToolIndexEntry(
  val id: String,
  val version: String,
  val name: String,
  val icon: String,
  val summary: String?,
  val asset: String,
  val size: Long,
  val unpackedSize: Long,
  val requires: List<String>,
  val kbtSha256: String,
  val manifestSha256: String,
  val capabilities: List<String>,
  val hasHomeTile: Boolean?,
)

internal class ToolIndexHost(val versionName: String, val versionCode: Long)

internal class ToolIndex(val hostVersionName: String, val tools: List<ToolIndexEntry>) {
  fun entry(id: String): ToolIndexEntry? = tools.firstOrNull { it.id == id }
}

internal class ToolIndexVerifier(
  private val rules: ToolBundleRules,
  private val keys: ToolKeyRing,
  private val hostVersionCode: Long,
) {
  fun verify(signed: SignedToolIndex): ToolIndex {
    val json = verified(signed)
    if (whole(json.opt(SCHEMA)) != rules.schemaVersion.toLong()) fail("is not schema ${rules.schemaVersion}")
    val host = host(json)
    if (host.versionCode != hostVersionCode) {
      reject(ToolRejection.OTHER_RELEASE, "${rules.indexFile} is for versionCode ${host.versionCode}, this build is $hostVersionCode")
    }
    val tools = json.optJSONArray(TOOLS) ?: fail("has no tools list")
    val entries = (0 until tools.length()).map { entry(tools.opt(it)) ?: fail("tools entry $it is malformed") }
    if (entries.map { it.id }.toSet().size != entries.size) fail("lists a tool twice")
    return ToolIndex(host.versionName, entries)
  }

  // A later release may change the schema.
  fun verifyHost(signed: SignedToolIndex): ToolIndexHost = host(verified(signed))

  private fun verified(signed: SignedToolIndex): JSONObject {
    val json = parse(signed.bytes)
    val keyId = signingKeyId(json)
    val key = keys.signer(keyId, ToolKeyUse.INSTALL)
      ?: reject(ToolRejection.UNTRUSTED_KEY, "${rules.indexFile} is signed by $keyId, not a pinned, unrevoked current or next tool key")
    if (!keys.verify(signed.bytes, signed.signature, key)) {
      reject(ToolRejection.SIGNATURE, "${rules.indexSigFile} does not verify with $keyId")
    }
    return json
  }

  private fun host(json: JSONObject): ToolIndexHost {
    val host = json.optJSONObject(HOST) ?: fail("names no host")
    val versionCode = whole(host.opt(VERSION_CODE)) ?: fail("has no host versionCode")
    val versionName = text(host.opt(VERSION_NAME), rules.semver) ?: fail("has no host versionName")
    return ToolIndexHost(versionName, versionCode)
  }

  private fun parse(bytes: ByteArray): JSONObject =
    try {
      JSONObject(String(bytes, Charsets.UTF_8))
    } catch (error: JSONException) {
      fail("is not a JSON object")
    }

  private fun signingKeyId(json: JSONObject): String {
    val signature = json.optJSONObject(SIGNATURE)
    if (signature == null || signature.opt(ALG) != rules.signatureAlg) fail("signature must be { alg: ${rules.signatureAlg}, keyId }")
    return text(signature.opt(KEY_ID), rules.keyId) ?: fail("signature has no keyId")
  }

  private fun entry(value: Any?): ToolIndexEntry? {
    val fields = value as? JSONObject ?: return null
    val size = whole(fields.opt(SIZE))?.takeIf { it in 1..rules.inflatedMaxBytes } ?: return null
    val summary = if (fields.has(SUMMARY)) text(fields.opt(SUMMARY), max = rules.summaryMax) ?: return null else null
    val id = text(fields.opt(ID), rules.id) ?: return null
    val unpackedSize = whole(fields.opt(UNPACKED_SIZE))?.takeIf { it in 0..rules.inflatedMaxBytes } ?: return null
    val requires = textList(fields.opt(REQUIRES))?.takeIf { rules.requiresOthers(it, id) } ?: return null
    val hasHomeTile = if (fields.has(HAS_HOME_TILE)) fields.opt(HAS_HOME_TILE) as? Boolean ?: return null else null
    return ToolIndexEntry(
      id = id,
      version = text(fields.opt(VERSION), rules.semver) ?: return null,
      name = text(fields.opt(NAME), max = rules.nameMax) ?: return null,
      icon = text(fields.opt(ICON)) ?: return null,
      summary = summary,
      asset = text(fields.opt(ASSET))?.takeIf(::isSinglePathSegment) ?: return null,
      size = size,
      unpackedSize = unpackedSize,
      requires = requires,
      kbtSha256 = text(fields.opt(KBT_SHA256), rules.sha256) ?: return null,
      manifestSha256 = text(fields.opt(MANIFEST_SHA256), rules.sha256) ?: return null,
      capabilities = textList(fields.opt(CAPABILITIES)) ?: return null,
      hasHomeTile = hasHomeTile,
    )
  }

  private fun isSinglePathSegment(asset: String): Boolean =
    asset.endsWith(rules.kbtExtension) && !asset.startsWith(".") &&
      asset.none { it == '/' || it == '\\' || it.isWhitespace() || it.isISOControl() }

  private fun text(value: Any?, pattern: Regex? = null, max: Int? = null): String? =
    (value as? String)?.takeIf { (pattern == null || pattern.matches(it)) && (max == null || it.length <= max) }

  private fun textList(value: Any?): List<String>? {
    val array = value as? JSONArray ?: return null
    val items = (0 until array.length()).map { array.opt(it) }
    return if (items.all { it is String }) items.map { it as String } else null
  }

  private fun whole(value: Any?): Long? = when (value) {
    is Int -> value.toLong()
    is Long -> value
    else -> null
  }

  private fun fail(problem: String): Nothing = reject(ToolRejection.INDEX, "${rules.indexFile} $problem")

  private companion object {
    const val SCHEMA = "schema"
    const val HOST = "host"
    const val VERSION_CODE = "versionCode"
    const val VERSION_NAME = "versionName"
    const val TOOLS = "tools"
    const val SIGNATURE = "signature"
    const val ALG = "alg"
    const val KEY_ID = "keyId"
    const val ID = "id"
    const val VERSION = "version"
    const val NAME = "name"
    const val ICON = "icon"
    const val SUMMARY = "summary"
    const val ASSET = "asset"
    const val SIZE = "size"
    const val UNPACKED_SIZE = "unpackedSize"
    const val REQUIRES = "requires"
    const val KBT_SHA256 = "kbtSha256"
    const val MANIFEST_SHA256 = "manifestSha256"
    const val CAPABILITIES = "capabilities"
    const val HAS_HOME_TILE = "hasHomeTile"
  }
}
