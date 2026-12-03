package com.kitbag.corenative.tools

import com.kitbag.corenative.library.JsonStateFile
import org.json.JSONObject
import java.util.concurrent.TimeUnit

internal interface ToolStatusStore {
  fun read(): SignedToolStatus?

  fun write(signed: SignedToolStatus)
}

internal class FileToolStatusStore(private val file: JsonStateFile) : ToolStatusStore {
  // An unreadable file reads as null, the same as an absent one: either way the baked-in list applies
  // until the next accepted status overwrites it.
  override fun read(): SignedToolStatus? =
    file.read(absent = null) { json -> SignedToolStatus(unhex(json.getString(STATUS)), unhex(json.getString(SIGNATURE))) }

  override fun write(signed: SignedToolStatus) =
    file.write(JSONObject().put(STATUS, hex(signed.bytes)).put(SIGNATURE, hex(signed.signature)))

  private companion object {
    const val STATUS = "status"
    const val SIGNATURE = "signature"
  }
}

internal interface ToolTrustState {
  val keys: ToolKeyRing

  val pinnedKeys: ToolKeyRing

  fun revokes(id: String, version: String, manifestSha256: String): Boolean

  fun pauses(id: String): Boolean
}

internal fun ToolTrustState.refuseRevoked(tool: VerifiedTool) {
  if (revokes(tool.id, tool.manifest.version, tool.manifestSha256)) {
    reject(ToolRejection.REVOKED, "${tool.id} ${tool.manifest.version} is withdrawn by the tool status file")
  }
}

internal fun ToolTrustState.isReplacement(
  entry: ToolIndexEntry?,
  installed: ToolManifest?,
  manifestSha256: String?,
): Boolean =
  entry != null && entry.manifestSha256 != manifestSha256 &&
    (installed == null || ToolVersions.compare(entry.version, installed.version) >= 0) &&
    !revokes(entry.id, entry.version, entry.manifestSha256)

internal fun ToolTrustState.refusePaused(id: String) {
  if (pauses(id)) reject(ToolRejection.PAUSED, "$id is paused by the tool status file")
}

internal class ToolTrust(
  pins: String,
  private val rules: ToolBundleRules,
  private val baked: ToolStatus,
  private val store: ToolStatusStore,
  private val clock: () -> Long = System::currentTimeMillis,
) : ToolTrustState {
  private val pinned = ToolKeyRing.parse(pins, emptySet(), rules)

  @Volatile
  private var newest: ToolStatus = stored() ?: baked

  override val keys: ToolKeyRing get() = pinned.revoking(newest.revokedKeys)

  override val pinnedKeys: ToolKeyRing get() = pinned

  override fun revokes(id: String, version: String, manifestSha256: String): Boolean =
    newest.revokes(id, version, manifestSha256)

  override fun pauses(id: String): Boolean = newest.pauses(id)

  val issuedAtMs: Long get() = newest.issuedAtMs

  @Synchronized
  fun accept(signed: SignedToolStatus): Boolean {
    val status = ToolStatusVerifier(rules, keys).verify(signed)
    if (status.issuedAtMs > clock() + AHEAD_MAX_MS) {
      reject(ToolRejection.STATUS, "the tool status file is issued more than a day ahead of this device's clock")
    }
    if (status.issuedAtMs <= newest.issuedAtMs) return false
    store.write(signed)
    newest = status
    return true
  }

  private fun stored(): ToolStatus? {
    val signed = store.read() ?: return null
    val status = try {
      ToolStatusVerifier(rules, pinned.revoking(baked.revokedKeys)).verify(signed)
    } catch (error: ToolRejected) {
      return null
    }
    return status.takeIf { it.issuedAtMs > baked.issuedAtMs }
  }

  private companion object {
    val AHEAD_MAX_MS = TimeUnit.DAYS.toMillis(1)
  }
}
