package com.cineai.camerapro

import android.content.ContentUris
import android.graphics.Bitmap
import android.net.Uri
import android.provider.MediaStore
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.util.UUID
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
@SdkSuppress(minSdkVersion = 29)
class RawMediaPublicationTest {
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext
    private val resolver get() = context.contentResolver

    private fun verifyPublicationAndRetry(source: File, mime: String) {
        val bytes = source.readBytes()
        val exportName = "cineai-raw-test-${UUID.randomUUID()}.${source.extension}"
        val album = "CineAI-Tests"
        val created = linkedMapOf<Long, Uri>()
        try {
            val first = publishCompletedRawMedia(resolver, context.packageName, source, exportName, album)
            created[ContentUris.parseId(first)] = first
            val projection = arrayOf(MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.MIME_TYPE,
                MediaStore.MediaColumns.RELATIVE_PATH, MediaStore.MediaColumns.IS_PENDING)
            checkNotNull(resolver.query(first, projection, null, null, null)).use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals(exportName, cursor.getString(0))
                assertEquals(mime, cursor.getString(1))
                assertEquals("Pictures/$album/", cursor.getString(2))
                assertEquals(0, cursor.getInt(3))
            }
            assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(first)).use { it.readBytes() })
            val retried = publishCompletedRawMedia(resolver, context.packageName, source, exportName, album)
            created[ContentUris.parseId(retried)] = retried
            assertEquals("Retry must reuse identical published capture", ContentUris.parseId(first), ContentUris.parseId(retried))
            assertArrayEquals(bytes, source.readBytes())
            assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(retried)).use { it.readBytes() })
        } finally {
            created.values.forEach { resolver.delete(it, null, null) }
            source.delete()
        }
    }

    @Test fun completedJpegUsesVerifiedPublicationAndIdempotentRetry() {
        val source = File.createTempFile("cineai-raw-jpeg-", ".jpg", context.cacheDir)
        val bitmap = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888)
        try {
            bitmap.eraseColor(0xff286eb4.toInt())
            source.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 95, it)) }
            verifyPublicationAndRetry(source, "image/jpeg")
        } finally {
            bitmap.recycle()
            source.delete()
        }
    }

    @Test fun dngTransportPreservesBytesAndReusesConfirmedCopy() {
        // Opaque fixture with TIFF signature: tests DNG routing/transport only, not RAW decoding.
        val source = File.createTempFile("cineai-raw-dng-", ".dng", context.cacheDir)
        try {
            source.writeBytes(byteArrayOf(0x49, 0x49, 42, 0, 8, 0, 0, 0) +
                ByteArray(150001) { (it % 251).toByte() })
            verifyPublicationAndRetry(source, "image/x-adobe-dng")
        } finally { source.delete() }
    }

    @Test fun rejectsEmptyCaptureBeforePublishing() {
        val source = File.createTempFile("cineai-raw-empty-", ".dng", context.cacheDir)
        val exportName = "cineai-raw-empty-${UUID.randomUUID()}.dng"
        try {
            val error = runCatching {
                publishCompletedRawMedia(resolver, context.packageName, source, exportName, "CineAI-Tests")
            }.exceptionOrNull()
            assertEquals("EMPTY_MEDIA", error?.message)
            assertTrue(source.isFile)
            assertEquals(0L, source.length())
        } finally { source.delete() }
    }
}
