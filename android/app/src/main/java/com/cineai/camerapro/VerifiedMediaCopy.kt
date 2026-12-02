package com.cineai.camerapro

import java.io.InputStream
import java.io.OutputStream
import java.security.DigestInputStream
import java.security.MessageDigest

/** Verify the published bytes without loading the entire capture into memory.
 * The caller owns the source stream and is responsible for rolling back a failed publication.
 */
internal fun writeVerifiedMedia(
    source: InputStream,
    expectedBytes: Long,
    openOutput: () -> OutputStream,
    openReadback: () -> InputStream
) {
    require(expectedBytes > 0) { "EMPTY_MEDIA" }
    val sourceDigest = MessageDigest.getInstance("SHA-256")
    val copied = openOutput().use { output ->
        DigestInputStream(source, sourceDigest).copyTo(output, 64 * 1024)
    }
    check(copied == expectedBytes) { "INCOMPLETE_MEDIA_COPY" }
    val publishedDigest = MessageDigest.getInstance("SHA-256")
    val buffer = ByteArray(64 * 1024)
    var readBytes = 0L
    openReadback().use { input ->
        while (true) {
            val count = input.read(buffer)
            if (count == -1) break
            if (count == 0) {
                val value = input.read()
                if (value == -1) break
                publishedDigest.update(value.toByte())
                readBytes++
            } else {
                publishedDigest.update(buffer, 0, count)
                readBytes += count.toLong()
            }
            check(readBytes <= expectedBytes) { "PUBLISHED_MEDIA_SIZE_MISMATCH" }
        }
    }
    check(readBytes == expectedBytes) { "PUBLISHED_MEDIA_SIZE_MISMATCH" }
    check(MessageDigest.isEqual(sourceDigest.digest(), publishedDigest.digest())) {
        "PUBLISHED_MEDIA_CONTENT_MISMATCH"
    }
}
