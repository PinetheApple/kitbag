package com.kitbag.corenative

internal enum class Distribution {
  GITHUB,
  FDROID,
  ;

  val code: String get() = "$DISTRIBUTION_PREFIX$name"

  private companion object {
    const val DISTRIBUTION_PREFIX = "DISTRIBUTION_"
  }
}
