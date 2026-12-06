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

    @Test fun preservesConflictingSameLengthCaptureAndReusesRecoveredCopy() {
        val original = File.createTempFile("cineai-collision-old-", ".dng", context.cacheDir)
        val replacement = File.createTempFile("cineai-collision-new-", ".dng", context.cacheDir)
        val exportName = "cineai-raw-collision-${UUID.randomUUID()}.dng"
        val album = "CineAI-Tests"
        val oldBytes = byteArrayOf(0x49, 0x49, 42, 0, 8, 0, 0, 0) +
            ByteArray(150001) { (it % 251).toByte() }
        val newBytes = oldBytes.clone().apply { this[70000] = (this[70000] + 1).toByte() }
        val created = linkedMapOf<Long, Uri>()
        fun publish(source: File): Uri {
            val uri = publishCompletedRawMedia(resolver, context.packageName, source, exportName, album)
            created[ContentUris.parseId(uri)] = uri
            return uri
        }
        fun read(uri: Uri): ByteArray =
            checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() }
        try {
            original.writeBytes(oldBytes)
            replacement.writeBytes(newBytes)
            val first = publish(original)
            val recovered = publish(replacement)
            assertNotEquals(ContentUris.parseId(first), ContentUris.parseId(recovered))
            assertArrayEquals(oldBytes, read(first))
            assertArrayEquals(newBytes, read(recovered))
            checkNotNull(resolver.query(recovered, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME),
                null, null, null)).use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals(exportName.removeSuffix(".dng") + "-recovered-1.dng", cursor.getString(0))
            }
            val retried = publish(replacement)
            assertEquals(ContentUris.parseId(recovered), ContentUris.parseId(retried))
            assertArrayEquals(oldBytes, read(first))
            assertArrayEquals(newBytes, read(retried))
            assertArrayEquals(oldBytes, original.readBytes())
            assertArrayEquals(newBytes, replacement.readBytes())
            assertEquals(2, created.size)
            // Simulate removal of the earlier gallery copy: a gap must not create a duplicate.
            assertEquals(1, resolver.delete(first, null, null))
            created.remove(ContentUris.parseId(first))
            val afterDeletion = publish(replacement)
            assertEquals(ContentUris.parseId(recovered), ContentUris.parseId(afterDeletion))
            assertArrayEquals(newBytes, read(afterDeletion))
            assertEquals(1, created.size)
        } finally {
            created.values.forEach { resolver.delete(it, null, null) }
            original.delete()
            replacement.delete()
        }
    }

    @Test fun concurrentRetriesReuseExactlyOnePublishedCapture() {
        val source = File.createTempFile("cineai-concurrent-", ".dng", context.cacheDir)
        val exportName = "cineai-concurrent-${UUID.randomUUID()}.dng"
        val album = "CineAI-Tests"
        val bytes = byteArrayOf(0x49, 0x49, 42, 0, 8, 0, 0, 0) +
            ByteArray(150001) { (it % 251).toByte() }
        val ready = java.util.concurrent.CountDownLatch(2)
        val start = java.util.concurrent.CountDownLatch(1)
        val pool = java.util.concurrent.Executors.newFixedThreadPool(2)
        val published = java.util.concurrent.ConcurrentLinkedQueue<Uri>()
        try {
            source.writeBytes(bytes)
            val futures = List(2) {
                pool.submit(java.util.concurrent.Callable {
                    ready.countDown()
                    check(start.await(10, java.util.concurrent.TimeUnit.SECONDS))
                    publishCompletedRawMedia(resolver, context.packageName, source, exportName, album)
                        .also { published.add(it) }
                })
            }
            assertTrue("Both export workers must be ready", ready.await(10, java.util.concurrent.TimeUnit.SECONDS))
            start.countDown()
            val results = futures.map { it.get(30, java.util.concurrent.TimeUnit.SECONDS) }
            assertEquals("Both exports must resolve to the same row",
                ContentUris.parseId(results[0]), ContentUris.parseId(results[1]))
            assertArrayEquals(bytes, source.readBytes())
            assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(results[0])).use { it.readBytes() })
            val collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            val selection = "(${MediaStore.MediaColumns.DISPLAY_NAME} = ? OR ${MediaStore.MediaColumns.DISPLAY_NAME} LIKE ?) AND ${MediaStore.MediaColumns.RELATIVE_PATH} = ?"
            val args = arrayOf(exportName, exportName.removeSuffix(".dng") + "%", "Pictures/$album/")
            checkNotNull(resolver.query(collection, arrayOf(MediaStore.MediaColumns._ID), selection, args, null)).use {
                assertEquals("Only one published row may exist", 1, it.count)
            }
        } finally {
            start.countDown()
            pool.shutdownNow()
            if (pool.awaitTermination(30, java.util.concurrent.TimeUnit.SECONDS)) {
                published.distinctBy { ContentUris.parseId(it) }.forEach { resolver.delete(it, null, null) }
                source.delete()
            }
        }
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
