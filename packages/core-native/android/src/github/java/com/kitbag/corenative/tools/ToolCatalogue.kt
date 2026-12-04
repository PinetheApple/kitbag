package com.kitbag.corenative.tools

import java.io.IOException

internal class InstalledToolState(
  val id: String,
  val manifestSha256: String?,
  val bytes: Long,
  val problem: ToolRejection?,
  val manifest: ToolManifest?,
  val keyRevoked: Boolean,
)

internal class ToolCatalogue(
  val index: ToolIndex?,
  val indexProblem: ToolRejection?,
  val installed: List<InstalledToolState>,
  val highWater: Map<String, HighWaterMark>,
  val highWaterProblem: ToolRejection?,
  val lifecycles: Map<String, ToolLifecycleState>,
) {
  val ids: List<String> get() = (index?.tools.orEmpty().map { it.id } + installed.map { it.id }).distinct()
}

internal class InstalledToolCheck(
  private val installed: InstalledTools,
  private val rules: ToolBundleRules,
  private val compatibility: ToolCompatibility,
  private val trust: ToolTrustState,
) {
  fun all(): List<InstalledToolState> = installed.installedIds().map(::check)

  fun check(id: String): InstalledToolState {
    val file = installed.kbtFile(id)
    val bytes = file.length()
    if (bytes > rules.inflatedMaxBytes) return rejected(id, bytes, ToolRejection.ZIP)
    return try {
      verified(id, file.readBytes())
    } catch (error: IOException) {
      rejected(id, bytes, ToolRejection.IO)
    }
  }

  private fun rejected(id: String, bytes: Long, rejection: ToolRejection) =
    InstalledToolState(id, null, bytes, rejection, null, keyRevoked = false)

  private fun verified(id: String, kbt: ByteArray): InstalledToolState {
    val bytes = kbt.size.toLong()
    return try {
      val tool = ToolVerifier(rules, trust.keys, null).verify(kbt, id, ToolKeyUse.LOAD)
      InstalledToolState(id, tool.manifestSha256, bytes, incompatibility(tool.manifest), tool.manifest, keyRevoked = false)
    } catch (error: ToolRejected) {
      if (error.rejection == ToolRejection.UNTRUSTED_KEY) signedByRevokedKey(id, kbt)?.let { return it }
      rejected(id, bytes, error.rejection)
    }
  }

  private fun signedByRevokedKey(id: String, kbt: ByteArray): InstalledToolState? {
    val tool = try {
      ToolVerifier(rules, trust.pinnedKeys, null).verify(kbt, id, ToolKeyUse.LOAD)
    } catch (error: ToolRejected) {
      return null
    }
    return InstalledToolState(id, tool.manifestSha256, kbt.size.toLong(), ToolRejection.UNTRUSTED_KEY, tool.manifest, keyRevoked = true)
  }

  private fun incompatibility(manifest: ToolManifest): ToolRejection? =
    try {
      compatibility.check(manifest)
      null
    } catch (error: ToolRejected) {
      error.rejection
    }
}

internal class ToolCatalogueReader(
  private val installed: InstalledToolCheck,
  private val installer: ToolInstaller,
  private val state: ToolInstallerState,
  private val lifecycles: ToolLifecycles,
) {
  fun read(): ToolCatalogue {
    val (index, problem) = try {
      installer.verifiedIndex() to null
    } catch (error: ToolRejected) {
      null to error.rejection
    }
    val marks = state.highWaterMarks()
    val marksProblem = if (marks == null) ToolRejection.IO else null
    val tools = installed.all()
    val states = tools.mapNotNull { tool -> lifecycles.of(tool, index)?.let { tool.id to it } }.toMap()
    return ToolCatalogue(index, problem, tools, marks.orEmpty(), marksProblem, states)
  }
}
