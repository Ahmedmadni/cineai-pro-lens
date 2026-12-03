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

    private fun insertPendingVideo(): Uri {
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, "cineai-test-${UUID.randomUUID()}.mp4")
            put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4")
            put(MediaStore.MediaColumns.RELATIVE_PATH, "Movies/CineAI-Tests")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        return checkNotNull(resolver.insert(
            MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values))
    }

    // Opaque bytes intentionally test the video collection's storage/metadata path, not decoding.
    private fun videoPayload(): ByteArray =
        "CineAI MediaStore video transport fixture".toByteArray(Charsets.UTF_8) + ByteArray(128) { it.toByte() }

    private fun pending(uri: Uri): Int =
        checkNotNull(resolver.query(uri, arrayOf(MediaStore.MediaColumns.IS_PENDING),
            null, null, null)).use { cursor ->
            check(cursor.moveToFirst())
            cursor.getInt(0)
        }


    @Test fun selectsCorrectImageAndVideoTargetsAcrossStorageApiLevels() {
        assertEquals(
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),
            mediaStoreCollection(isVideo = false, sdkInt = 35)
        )
        assertEquals(
            MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),
            mediaStoreCollection(isVideo = true, sdkInt = 35)
        )
        assertEquals(
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            mediaStoreCollection(isVideo = false, sdkInt = 28)
        )
        assertEquals(
            MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
            mediaStoreCollection(isVideo = true, sdkInt = 28)
        )
        assertEquals("Pictures/Cine_AI_Test", mediaStoreRelativePath(false, """Cine/AI\Test""", 35))
        assertEquals("Movies/Cine_AI_Test", mediaStoreRelativePath(true, """Cine/AI\Test""", 35))
        assertNull(mediaStoreRelativePath(true, "CineAI", 28))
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
    private fun countOwnedTestRow(
        uri: Uri,
        collection: Uri = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    ): Int {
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

    @Test fun publishesVideoPayloadToMoviesCollectionWithExactMetadata() {
        val bytes = videoPayload()
        val uri = insertPendingVideo()
        try {
            assertEquals(1, pending(uri))
            bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong()) }
            assertEquals(0, pending(uri))
            val projection = arrayOf(
                MediaStore.MediaColumns.MIME_TYPE,
                MediaStore.MediaColumns.RELATIVE_PATH
            )
            checkNotNull(resolver.query(uri, projection, null, null, null)).use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals("video/mp4", cursor.getString(0))
                assertEquals("Movies/CineAI-Tests/", cursor.getString(1))
            }
            val actual = checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() }
            assertArrayEquals(bytes, actual)
        } finally {
            resolver.delete(uri, null, null)
        }
    }

    @Test fun exportedRealMp4RetainsDecodableVideoTrack() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val encoded = instrumentation.context.assets.open("blue-64x48-h264.mp4.b64")
            .bufferedReader().use { it.readText() }
        val bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT)
        assertEquals(1642, bytes.size)
        val hash = java.security.MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
        assertEquals("29859edd2aaf453411940cefe5b45b8588c52efd14d1b17d658dbcb757e9fe4d", hash)
        val uri = insertPendingVideo()
        try {
            bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong()) }
            assertEquals(0, pending(uri))
            assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() })
            val extractor = android.media.MediaExtractor()
            try {
                extractor.setDataSource(instrumentation.targetContext, uri, null)
                assertEquals(1, extractor.trackCount)
                val format = extractor.getTrackFormat(0)
                assertEquals("video/avc", format.getString(android.media.MediaFormat.KEY_MIME))
                assertEquals(64, format.getInteger(android.media.MediaFormat.KEY_WIDTH))
                assertEquals(48, format.getInteger(android.media.MediaFormat.KEY_HEIGHT))
                extractor.selectTrack(0)
                val sample = java.nio.ByteBuffer.allocate(4096)
                var count = 0
                while (extractor.readSampleData(sample, 0) >= 0) {
                    count++
                    check(count <= 10) { "Unexpected extra video samples" }
                    sample.clear()
                    if (!extractor.advance()) break
                }
                assertEquals(10, count)
            } finally { extractor.release() }
            val decoder = android.media.MediaMetadataRetriever()
            try {
                decoder.setDataSource(instrumentation.targetContext, uri)
                val duration = decoder.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                assertNotNull(duration)
                assertTrue(duration!! in 900L..1100L)
                val frame = checkNotNull(decoder.getFrameAtTime(0L, android.media.MediaMetadataRetriever.OPTION_CLOSEST_SYNC))
                try {
                    assertEquals(64, frame.width)
                    assertEquals(48, frame.height)
                    val pixel = frame.getPixel(32, 24)
                    assertTrue("Decoded frame should remain predominantly blue",
                        android.graphics.Color.blue(pixel) > 150 &&
                        android.graphics.Color.red(pixel) < 80 &&
                        android.graphics.Color.green(pixel) < 80)
                } finally { frame.recycle() }
            } finally { decoder.release() }
        } finally {
            resolver.delete(uri, null, null)
        }
    }

    private data class TrackTiming(
        val durationUs: Long,
        val presentationTimesUs: List<Long>
    )

    private fun trackTiming(
        mime: String,
        open: (android.media.MediaExtractor) -> Unit
    ): TrackTiming {
        val extractor = android.media.MediaExtractor()
        try {
            open(extractor)
            assertEquals("Fixture must have audio and video tracks", 2, extractor.trackCount)
            val index = (0 until extractor.trackCount).single {
                extractor.getTrackFormat(it).getString(android.media.MediaFormat.KEY_MIME) == mime
            }
            val format = extractor.getTrackFormat(index)
            if (mime == "audio/mp4a-latm") {
                assertEquals(8000, format.getInteger(android.media.MediaFormat.KEY_SAMPLE_RATE))
                assertEquals(1, format.getInteger(android.media.MediaFormat.KEY_CHANNEL_COUNT))
            } else {
                assertEquals(64, format.getInteger(android.media.MediaFormat.KEY_WIDTH))
                assertEquals(48, format.getInteger(android.media.MediaFormat.KEY_HEIGHT))
            }
            extractor.selectTrack(index)
            val times = mutableListOf<Long>()
            while (extractor.sampleTrackIndex >= 0) {
                assertEquals(index, extractor.sampleTrackIndex)
                times.add(extractor.sampleTime)
                check(times.size <= 32) { "Unexpected fixture sample count" }
                if (!extractor.advance()) break
            }
            assertTrue("Track must contain samples", times.isNotEmpty())
            assertTrue("Presentation times must be strictly increasing", times.zipWithNext().all { (a, b) -> b > a })
            return TrackTiming(format.getLong(android.media.MediaFormat.KEY_DURATION), times)
        } finally { extractor.release() }
    }

    @Test fun exportedMp4PreservesAudioAndVideoPresentationTimes() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val encoded = instrumentation.context.assets.open("blue-tone-64x48.mp4.b64")
            .bufferedReader().use { it.readText() }
        val bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT)
        assertEquals(2343, bytes.size)
        val hash = java.security.MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
        assertEquals("ffcb50f809ad8e2f182bb9bbd1caeae9c45fa731ae6d4d315b0a136f7cce9288", hash)
        val source = java.io.File.createTempFile("cineai-av-fixture-", ".mp4", instrumentation.targetContext.cacheDir)
        try {
            source.writeBytes(bytes)
            val sourceVideo = trackTiming("video/avc") { it.setDataSource(source.absolutePath) }
            val sourceAudio = trackTiming("audio/mp4a-latm") { it.setDataSource(source.absolutePath) }
            assertEquals(10, sourceVideo.presentationTimesUs.size)
            assertTrue(sourceAudio.presentationTimesUs.size in 7..9)
            assertTrue(sourceVideo.durationUs in 900_000L..1_200_000L)
            assertTrue(sourceAudio.durationUs in 900_000L..1_200_000L)
            // Account for AAC priming and sample durations; do not claim lip-sync measurement.
            assertTrue(kotlin.math.abs(sourceAudio.durationUs - sourceVideo.durationUs) <= 200_000L)
            assertTrue(kotlin.math.abs(sourceAudio.presentationTimesUs.first() -
                sourceVideo.presentationTimesUs.first()) <= 200_000L)
            assertTrue(kotlin.math.abs(sourceAudio.presentationTimesUs.last() -
                sourceVideo.presentationTimesUs.last()) <= 200_000L)
            val uri = insertPendingVideo()
            try {
                bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong()) }
                assertEquals(0, pending(uri))
                assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() })
                val exportedVideo = trackTiming("video/avc") { it.setDataSource(instrumentation.targetContext, uri, null) }
                val exportedAudio = trackTiming("audio/mp4a-latm") { it.setDataSource(instrumentation.targetContext, uri, null) }
                assertEquals("Video timing changed after export", sourceVideo, exportedVideo)
                assertEquals("Audio timing changed after export", sourceAudio, exportedAudio)
            } finally {
                resolver.delete(uri, null, null)
            }
        } finally {
            assertTrue("Temporary fixture should be removed", source.delete())
        }
    }

    @Test fun deletesFailedVideoPublicationAndPreservesSource() {
        val bytes = videoPayload()
        val original = bytes.clone()
        val uri = insertPendingVideo()
        val collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        try {
            assertEquals(1, pending(uri))
            assertEquals(1, countOwnedTestRow(uri, collection))
            val failure = runCatching {
                bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong() + 1) }
            }.exceptionOrNull()
            assertEquals("INCOMPLETE_MEDIA_COPY", failure?.message)
            assertEquals(0, countOwnedTestRow(uri, collection))
            assertArrayEquals(original, bytes)
        } finally {
            if (countOwnedTestRow(uri, collection) > 0) resolver.delete(uri, null, null)
        }
    }


    @Test fun rollsBackPartiallyWrittenImageWhenSourceReadFails() {
        val bytes = png()
        val original = bytes.clone()
        val uri = insertPending()
        val source = object : java.io.InputStream() {
            private var offset = 0
            override fun read(): Int {
                if (offset >= 32) throw java.io.IOException("simulated source failure")
                return bytes[offset++].toInt() and 0xff
            }
            override fun read(target: ByteArray, start: Int, length: Int): Int {
                if (offset >= 32) throw java.io.IOException("simulated source failure")
                val count = minOf(length, 32 - offset)
                bytes.copyInto(target, start, offset, offset + count)
                offset += count
                return count
            }
        }
        try {
            val failure = runCatching {
                completeMediaStoreExport(resolver, uri, source, bytes.size.toLong())
            }.exceptionOrNull()
            assertEquals("simulated source failure", failure?.message)
            assertEquals("Partial MediaStore row must be rolled back", 0, countOwnedTestRow(uri))
            assertArrayEquals(original, bytes)
        } finally {
            if (countOwnedTestRow(uri) > 0) resolver.delete(uri, null, null)
        }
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
