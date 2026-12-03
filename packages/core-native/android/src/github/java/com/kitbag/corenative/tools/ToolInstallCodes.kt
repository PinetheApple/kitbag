package com.kitbag.corenative.tools

internal enum class ToolInstallStage {
  DOWNLOADING,
  RETRYING,
  CHECKING,
  INSTALLING,
  INSTALLED,
  FAILED,
  CANCELLED,
  ;

  val code: String get() = "$STAGE_PREFIX$name"

  private companion object {
    const val STAGE_PREFIX = "TOOL_STAGE_"
  }
}

internal enum class ToolLifecycle {
  NEEDS_UPDATE,
  PAUSED_BY_KITBAG,
  WITHDRAWN,
  STOPPED,
  ;

  val code: String get() = "$LIFECYCLE_PREFIX$name"

  private companion object {
    const val LIFECYCLE_PREFIX = "TOOL_LIFECYCLE_"
  }
}

internal enum class ToolStatusCheck {
  ACCEPTED,
  UNCHANGED,
  REJECTED,
  OFFLINE,
  ;

  val code: String get() = "$STATUS_CHECK_PREFIX$name"

  private companion object {
    const val STATUS_CHECK_PREFIX = "TOOL_STATUS_CHECK_"
  }
}

internal enum class ToolDownloads {
  UNASKED,
  ON,
  OFF,
  ;

  val code: String get() = "$DOWNLOADS_PREFIX$name"

  companion object {
    private const val DOWNLOADS_PREFIX = "TOOL_DOWNLOADS_"

    fun ofCode(code: String): ToolDownloads? = entries.firstOrNull { it.code == code }
  }
}
