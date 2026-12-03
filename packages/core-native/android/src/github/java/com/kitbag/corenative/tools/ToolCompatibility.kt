package com.kitbag.corenative.tools

internal class ToolCompatibility(
  private val rules: ToolBundleRules,
  private val hostVersionCode: Long,
  private val hostRuntime: ToolRuntime,
) {
  fun check(manifest: ToolManifest) {
    val inRange = hostVersionCode >= manifest.minVersionCode &&
      (manifest.maxVersionCode == null || hostVersionCode <= manifest.maxVersionCode)
    if (!inRange) reject(ToolRejection.INCOMPATIBLE, "${manifest.id} ${manifest.version} does not run on versionCode $hostVersionCode")
    val apiFits = manifest.hostApiMajor == rules.hostApiMajor.toLong() && rules.hostApiMinor >= manifest.hostApiMinMinor
    if (!apiFits) {
      reject(
        ToolRejection.INCOMPATIBLE,
        "${manifest.id} needs host API ${manifest.hostApiMajor}.${manifest.hostApiMinMinor}, this host is ${rules.hostApiMajor}.${rules.hostApiMinor}",
      )
    }
    if (manifest.runtime != hostRuntime) {
      reject(ToolRejection.INCOMPATIBLE, "${manifest.id} was built for ${manifest.runtime}, this host runs $hostRuntime")
    }
  }
}
