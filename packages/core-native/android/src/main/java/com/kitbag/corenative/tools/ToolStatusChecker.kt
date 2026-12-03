package com.kitbag.corenative.tools

import java.io.ByteArrayOutputStream

internal class ToolStatusChecker(
  private val rules: ToolBundleRules,
  private val downloader: ToolDownloader,
  private val trust: ToolTrust,
  private val mayConnect: () -> Boolean,
) {
  private val source = ToolReleaseSource(rules)

  fun check(): ToolStatusCheck {
    if (!mayConnect()) reject(ToolRejection.DOWNLOADS_OFF, "tool downloads are not on")
    val signed = try {
      SignedToolStatus(fetch(rules.statusFile, rules.statusMaxBytes), fetch(rules.statusSigFile, rules.statusSigMaxBytes))
    } catch (failure: ToolDownloadFailed) {
      return if (failure.rejection == ToolRejection.TOO_LARGE) ToolStatusCheck.REJECTED else ToolStatusCheck.OFFLINE
    } catch (stopped: ToolInstallStopped) {
      reject(ToolRejection.DOWNLOADS_OFF, "tool downloads were turned off", stopped)
    }
    return try {
      outcome(signed)
    } catch (error: ToolRejected) {
      ToolStatusCheck.REJECTED
    }
  }

  private fun outcome(signed: SignedToolStatus): ToolStatusCheck {
    if (trust.accept(signed)) return ToolStatusCheck.ACCEPTED
    val issuedAtMs = ToolStatusParser(rules).parse(signed.bytes).issuedAtMs
    return if (issuedAtMs == trust.issuedAtMs) ToolStatusCheck.UNCHANGED else ToolStatusCheck.REJECTED
  }

  private fun fetch(asset: String, maxBytes: Int): ByteArray {
    val sink = ByteArrayOutputStream()
    downloader.fetch(source.latestUrl(asset), ToolFetch(maxBytes.toLong(), sink, {}, mayConnect) { !mayConnect() })
    return sink.toByteArray()
  }
}
