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

    @Test fun deletesFailedPublicationAndPreservesSource() {
        val bytes = png()
        val original = bytes.clone()
        val uri = insertPending()
        try {
            assertEquals(1, pending(uri))
            val failure = runCatching {
                bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong() + 1) }
            }.exceptionOrNull()
            assertEquals("INCOMPLETE_MEDIA_COPY", failure?.message)
            @Suppress("DEPRECATION")
            val remaining = resolver.query(MediaStore.setIncludePending(uri),
                arrayOf(MediaStore.MediaColumns._ID), null, null, null)
            assertNotNull(remaining)
            remaining!!.use { assertEquals(0, it.count) }
            assertArrayEquals(original, bytes)
        } finally {
            resolver.delete(uri, null, null)
        }
    }
}
