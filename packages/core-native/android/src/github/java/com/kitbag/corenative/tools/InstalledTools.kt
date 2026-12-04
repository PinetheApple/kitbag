package com.kitbag.corenative.tools

import java.io.File
import java.io.IOException

internal fun ensureDir(dir: File): File {
  if (!dir.isDirectory && !dir.mkdirs()) throw IOException("Could not create ${dir.name}")
  return dir
}

internal class InstalledTools(root: File, private val rules: ToolBundleRules) {
  val toolsDir = File(root, TOOLS_DIR)
  val stagingDir = File(toolsDir, STAGING_DIR)

  fun requireValidId(id: String) {
    if (!rules.id.matches(id)) reject(ToolRejection.BAD_ID, "$id is not a tool id")
  }

  fun toolDir(id: String): File {
    requireValidId(id)
    return File(toolsDir, id)
  }

  fun kbtFile(id: String): File = File(toolDir(id), id + rules.kbtExtension)

  fun installedIds(): List<String> =
    toolsDir.listFiles().orEmpty().map { it.name }.filter { rules.id.matches(it) && kbtFile(it).isFile }.sorted()

  private companion object {
    const val TOOLS_DIR = "tools"
    const val STAGING_DIR = ".staging"
  }
}

internal interface BytecodeHandOff {
  fun handOff(toolId: String, bytecode: ByteArray, bytecodeVersion: Int)

  fun drop(toolId: String): Boolean
}

internal class InstalledToolLoader(
  private val installed: InstalledTools,
  private val rules: ToolBundleRules,
  private val trust: ToolTrustState,
  private val compatibility: ToolCompatibility,
  private val handOff: BytecodeHandOff,
  private val markers: ToolLoadMarking,
  private val index: () -> ToolIndex?,
) {
  fun load(id: String) {
    val file = installed.kbtFile(id)
    try {
      if (markers.isStopped(id)) reject(ToolRejection.STOPPED, "$id stopped while loading; it loads again after a restart")
      trust.refusePaused(id)
      if (!file.isFile) reject(ToolRejection.NOT_INSTALLED, "$id is not installed")
      if (file.length() > rules.inflatedMaxBytes) reject(ToolRejection.ZIP, "$id is larger than any bundle may be")
      val tool = ToolVerifier(rules, trust.keys, null).verify(file.readBytes(), id, ToolKeyUse.LOAD)
      compatibility.check(tool.manifest)
      refuseReplacedWithdrawn(tool)
      markers.markLoading(id)
      handOffVerified(tool)
    } catch (error: Throwable) {
      handOff.drop(id)
      endMark(id, error)
      throw error
    }
  }

  private fun refuseReplacedWithdrawn(tool: VerifiedTool) {
    if (!trust.revokes(tool.id, tool.manifest.version, tool.manifestSha256)) return
    if (trust.isReplacement(index()?.entry(tool.id), tool.manifest, tool.manifestSha256)) {
      reject(ToolRejection.WITHDRAWN, "${tool.id} ${tool.manifest.version} is withdrawn and the index lists its replacement")
    }
  }

  private fun endMark(id: String, error: Throwable) {
    try {
      markers.markEnded(id)
    } catch (ended: Exception) {
      error.addSuppressed(ended)
    }
  }

  private fun handOffVerified(tool: VerifiedTool) {
    try {
      handOff.handOff(tool.id, tool.bytecode, tool.bytecodeVersion)
    } catch (error: RuntimeException) {
      reject(ToolRejection.HANDOFF, "native refused ${tool.id}: ${error.message}", error)
    } catch (error: OutOfMemoryError) {
      reject(ToolRejection.HANDOFF, "native cannot hold ${tool.id}", error)
    }
  }
}
