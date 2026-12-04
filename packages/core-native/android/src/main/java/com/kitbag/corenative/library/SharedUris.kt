package com.kitbag.corenative.library

import android.content.ContentResolver
import android.content.Intent

internal object SharedUris {
  private val FILE_SCHEMES = setOf(ContentResolver.SCHEME_CONTENT, ContentResolver.SCHEME_FILE)

  fun isFile(scheme: String?): Boolean = scheme in FILE_SCHEMES

  fun <T> taken(action: String?, uris: List<T>, scheme: (T) -> String?): List<T> =
    uris.filterNot { action == Intent.ACTION_VIEW && !isFile(scheme(it)) }
}
