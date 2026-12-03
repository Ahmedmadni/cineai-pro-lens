package com.cineai.camerapro

import android.content.ContentValues
import android.graphics.Bitmap
import android.net.Uri
import android.provider.MediaStore
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import java.io.ByteArrayOutputStream
import java.util.UUID
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

/** Uses actual Android MediaStore and the production publication routine, no sensor needed. */
@RunWith(AndroidJUnit4::class)
@SdkSuppress(minSdkVersion = 29)
class MediaStorePublicationTest {
    private val resolver get() = InstrumentationRegistry.getInstrumentation().targetContext.contentResolver

    private fun png(): ByteArray {
        val bitmap = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888)
        return try {
            bitmap.eraseColor(0xff285ab0.toInt())
            ByteArrayOutputStream().use { output ->
                check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, output))
                output.toByteArray()
            }
        } finally { bitmap.recycle() }
    }

    private fun insertPending(): Uri {
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, "cineai-test-${UUID.randomUUID()}.png")
            put(MediaStore.MediaColumns.MIME_TYPE, "image/png")
            put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/CineAI-Tests")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        return checkNotNull(resolver.insert(
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values))
    }

    private fun pending(uri: Uri): Int =
        checkNotNull(resolver.query(uri, arrayOf(MediaStore.MediaColumns.IS_PENDING),
            null, null, null)).use { cursor ->
            check(cursor.moveToFirst())
            cursor.getInt(0)
        }

    @Test fun publishesVerifiedImageAndClearsPending() {
        val bytes = png()
        val uri = insertPending()
        try {
            assertEquals(1, pending(uri))
            bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong()) }
            assertEquals(0, pending(uri))
            val actual = checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() }
            assertArrayEquals(bytes, actual)
        } finally {
            resolver.delete(uri, null, null)
        }
    }

    /** Query the visible collection, not a deleted item URI (which can throw SecurityException).
     * Include pending and trashed rows on API 30+, so merely hiding the row cannot pass.
     */
    @Suppress("DEPRECATION")
    private fun countOwnedTestRow(uri: Uri): Int {
        val collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val id = android.content.ContentUris.parseId(uri).toString()
        val projection = arrayOf(MediaStore.MediaColumns._ID)
        val selection = "${MediaStore.MediaColumns._ID} = ?"
        val cursor = if (android.os.Build.VERSION.SDK_INT >= 30) {
            val args = android.os.Bundle().apply {
                putString(android.content.ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                putStringArray(android.content.ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, arrayOf(id))
                putInt(MediaStore.QUERY_ARG_MATCH_PENDING, MediaStore.MATCH_INCLUDE)
                putInt(MediaStore.QUERY_ARG_MATCH_TRASHED, MediaStore.MATCH_INCLUDE)
            }
            resolver.query(collection, projection, args, null)
        } else {
            resolver.query(MediaStore.setIncludePending(collection), projection, selection, arrayOf(id), null)
        }
        return checkNotNull(cursor).use { it.count }
    }

    @Test fun deletesFailedPublicationAndPreservesSource() {
        val bytes = png()
        val original = bytes.clone()
        val uri = insertPending()
        try {
            assertEquals(1, pending(uri))
            assertEquals("Pending row must be observable before rollback", 1, countOwnedTestRow(uri))
            val failure = runCatching {
                bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong() + 1) }
            }.exceptionOrNull()
            assertEquals("INCOMPLETE_MEDIA_COPY", failure?.message)
            assertEquals("Failed publication must leave no visible or pending row", 0, countOwnedTestRow(uri))
            assertArrayEquals(original, bytes)
        } finally {
            // A second delete against an already deleted item may itself fail on API 35.
            // Only clean up if the uniquely created row still exists.
            if (countOwnedTestRow(uri) > 0) resolver.delete(uri, null, null)
        }
    }
}
