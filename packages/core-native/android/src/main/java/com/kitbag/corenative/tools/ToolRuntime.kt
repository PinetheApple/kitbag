package com.kitbag.corenative.tools

import org.json.JSONObject

internal data class ToolRuntime(val bytecodeVersion: Int, val packages: Map<String, String>) {
  companion object {
    val host: ToolRuntime by lazy { parse(JSONObject(TOOL_HOST_RUNTIME_JSON), ToolBundleRules.bundled) }

    fun parse(json: JSONObject, rules: ToolBundleRules): ToolRuntime =
      ToolRuntime(json.getInt(rules.bytecodeVersionField), rules.runtimePackageFields.associateWith(json::getString))
  }
}
