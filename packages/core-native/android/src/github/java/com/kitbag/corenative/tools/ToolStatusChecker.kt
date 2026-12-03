package com.kitbag.corenative.tools

import java.io.ByteArrayOutputStream

internal class ToolStatusResult(val outcome: ToolStatusCheck, val newerKitbag: String?)

internal class ToolStatusChecker(
  private val rules: ToolBundleRules,
  private val downloader: ToolDownloader,
  private val trust: ToolTrust,
  private val hostVersionCode: Long,
  private val mayConnect: () -> Boolean,
) {
  private val source = ToolReleaseSource(rules)

  fun check(): ToolStatusResult {
    if (!mayConnect()) reject(ToolRejection.DOWNLOADS_OFF, "tool downloads are not on")
    return ToolStatusResult(status(), newerKitbag())
  }

  private fun status(): ToolStatusCheck {
    val signed = try {
      SignedToolStatus(fetch(rules.statusFile, rules.statusMaxBytes), fetch(rules.statusSigFile, rules.statusSigMaxBytes))
    } catch (failure: ToolDownloadFailed) {
      return if (failure.rejection in REFUSED) ToolStatusCheck.REJECTED else ToolStatusCheck.OFFLINE
    } catch (stopped: ToolInstallStopped) {
      reject(ToolRejection.DOWNLOADS_OFF, "tool downloads were turned off", stopped)
    }
    return try {
      applyAndClassify(signed)
    } catch (error: ToolRejected) {
      ToolStatusCheck.REJECTED
    }
  }

  private fun applyAndClassify(signed: SignedToolStatus): ToolStatusCheck =
    if (trust.accept(signed)) ToolStatusCheck.ACCEPTED else ToolStatusCheck.UNCHANGED

  private fun newerKitbag(): String? {
    val latest = try {
      val signed = SignedToolIndex(fetch(rules.indexFile, rules.indexMaxBytes), fetch(rules.indexSigFile, rules.indexSigMaxBytes))
      ToolIndexVerifier(rules, trust.keys, hostVersionCode).verifyHost(signed)
    } catch (failure: ToolDownloadFailed) {
      return null
    } catch (stopped: ToolInstallStopped) {
      return null
    } catch (error: ToolRejected) {
      return null
    } catch (tooDeep: StackOverflowError) {
      return null
    }
    return latest.versionName.takeIf { latest.versionCode > hostVersionCode }
  }

  private fun fetch(asset: String, maxBytes: Int): ByteArray {
    val sink = ByteArrayOutputStream()
    val fetch = ToolFetch(
      maxBytes = maxBytes.toLong(),
      sink = sink,
      onBytes = {},
      mayConnect = mayConnect,
      cancelled = { !mayConnect() },
    )
    downloader.fetch(source.latestUrl(asset), fetch)
    return sink.toByteArray()
  }

  private companion object {
    val REFUSED = setOf(ToolRejection.TOO_LARGE, ToolRejection.NOT_HTTPS, ToolRejection.TOO_MANY_REDIRECTS)
  }
}
