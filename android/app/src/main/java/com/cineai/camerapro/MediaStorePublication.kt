package com.cineai.camerapro

import android.content.ContentResolver
import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import java.io.InputStream

/** Complete an app-owned, newly inserted row; roll it back on any failure. */
internal fun completeMediaStoreExport(
    resolver: ContentResolver,
    uri: Uri,
    input: InputStream,
    expectedBytes: Long
) {
    try {
        writeVerifiedMedia(input, expectedBytes,
            openOutput = { resolver.openOutputStream(uri, "w") ?: error("STREAM_FAILED") },
            openReadback = { resolver.openInputStream(uri) ?: error("VERIFY_STREAM_FAILED") })
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
            check(resolver.update(uri, values, null, null) > 0) { "PUBLISH_FAILED" }
        }
    } catch (e: Exception) {
        runCatching { resolver.delete(uri, null, null) }
        throw e
    }
}
