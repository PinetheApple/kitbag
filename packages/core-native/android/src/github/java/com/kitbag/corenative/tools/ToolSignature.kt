package com.kitbag.corenative.tools

import org.json.JSONObject

internal object ToolSignature {
  private const val ALG = "alg"
  private const val KEY_ID = "keyId"
  private const val NO_KEY_ID = "signature has no keyId"

  fun shape(rules: ToolBundleRules): String = "signature must be { alg: ${rules.signatureAlg}, keyId }"

  fun keyId(signature: Any?, rules: ToolBundleRules, fail: (String) -> Nothing): String {
    val fields = signature as? JSONObject
    if (fields == null || fields.opt(ALG) != rules.signatureAlg) fail(shape(rules))
    return (fields.opt(KEY_ID) as? String)?.takeIf(rules.keyId::matches) ?: fail(NO_KEY_ID)
  }
}
