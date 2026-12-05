package com.kitbag.corenative.stemdeck

import com.kitbag.corenative.hex
import java.security.MessageDigest
import java.security.cert.Certificate

object CertFingerprint {
  private const val ALGORITHM = "SHA-256"

  fun of(certificate: Certificate): String =
    hex(MessageDigest.getInstance(ALGORITHM).digest(certificate.encoded))

  fun same(a: String, b: String): Boolean =
    MessageDigest.isEqual(a.lowercase().toByteArray(), b.lowercase().toByteArray())
}
