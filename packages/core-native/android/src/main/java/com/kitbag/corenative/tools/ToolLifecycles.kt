package com.kitbag.corenative.tools

internal class ToolLifecycleState(val lifecycle: ToolLifecycle, val replacementAvailable: Boolean)

internal class ToolLifecycles(private val trust: ToolTrustState, private val isStopped: (String) -> Boolean) {
  fun of(tool: InstalledToolState, index: ToolIndex?): ToolLifecycleState? {
    val lifecycle = lifecycle(tool) ?: return null
    return ToolLifecycleState(lifecycle, hasReplacement(tool, index))
  }

  private fun lifecycle(tool: InstalledToolState): ToolLifecycle? =
    when {
      trust.pauses(tool.id) -> ToolLifecycle.PAUSED_BY_KITBAG
      tool.problem == ToolRejection.INCOMPATIBLE -> ToolLifecycle.NEEDS_UPDATE
      isStopped(tool.id) -> ToolLifecycle.STOPPED
      isWithdrawn(tool) -> ToolLifecycle.WITHDRAWN
      else -> null
    }

  private fun isWithdrawn(tool: InstalledToolState): Boolean {
    if (tool.keyRevoked) return true
    val version = tool.manifest?.version ?: return false
    val manifestSha256 = tool.manifestSha256 ?: return false
    return trust.revokes(tool.id, version, manifestSha256)
  }

  private fun hasReplacement(tool: InstalledToolState, index: ToolIndex?): Boolean =
    trust.isReplacement(index?.entry(tool.id), tool.manifest, tool.manifestSha256)
}
