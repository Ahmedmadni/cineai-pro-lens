package com.cineai.camerapro

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import org.junit.Assert.*
import org.junit.Test

class VerifiedMediaCopyTest {
    private val bytes = ByteArray(150001) { (it % 251).toByte() }

    private fun verify(expected: Long = bytes.size.toLong(), transform: (ByteArray) -> ByteArray = { it }) {
        val output = ByteArrayOutputStream()
        writeVerifiedMedia(bytes.inputStream(), expected, { output },
            { ByteArrayInputStream(transform(output.toByteArray())) })
    }

    @Test fun acceptsIdenticalMediaAcrossBufferBoundaries() {
        verify()
    }

    @Test fun rejectsTruncatedSourceBeforeReadback() {
        var opened = false
        val error = runCatching {
            writeVerifiedMedia(bytes.inputStream(), bytes.size.toLong() + 1,
                { ByteArrayOutputStream() }, { opened = true; bytes.inputStream() })
        }.exceptionOrNull()
        assertEquals("INCOMPLETE_MEDIA_COPY", error?.message)
        assertFalse(opened)
    }

    @Test fun rejectsShortPublishedCopy() {
        assertEquals("PUBLISHED_MEDIA_SIZE_MISMATCH",
            runCatching { verify { it.copyOf(it.size - 1) } }.exceptionOrNull()?.message)
    }

    @Test fun rejectsExtraPublishedBytes() {
        assertEquals("PUBLISHED_MEDIA_SIZE_MISMATCH",
            runCatching { verify { it + byteArrayOf(7) } }.exceptionOrNull()?.message)
    }

    @Test fun rejectsEqualLengthCorruptedCopy() {
        assertEquals("PUBLISHED_MEDIA_CONTENT_MISMATCH",
            runCatching { verify { it.clone().apply { this[70000] = (this[70000] + 1).toByte() } } }.exceptionOrNull()?.message)
    }

    @Test fun propagatesReadbackFailure() {
        val error = runCatching {
            writeVerifiedMedia(bytes.inputStream(), bytes.size.toLong(),
                { ByteArrayOutputStream() }, { throw IOException("read failed") })
        }.exceptionOrNull()
        assertTrue(error is IOException)
    }


    @Test fun propagatesOutputFailureWithoutOpeningReadback() {
        var readbackOpened = false
        val output = object : java.io.OutputStream() {
            override fun write(value: Int) { throw IOException("write failed") }
        }
        val error = runCatching {
            writeVerifiedMedia(bytes.inputStream(), bytes.size.toLong(), { output },
                { readbackOpened = true; ByteArrayInputStream(bytes) })
        }.exceptionOrNull()
        assertEquals("write failed", error?.message)
        assertFalse(readbackOpened)
    }

    @Test fun closesOutputWhenSourceReadFails() {
        var closed = false
        val output = object : ByteArrayOutputStream() {
            override fun close() { closed = true; super.close() }
        }
        val source = object : java.io.InputStream() {
            override fun read(): Int = throw IOException("source read failed")
        }
        val error = runCatching {
            writeVerifiedMedia(source, 10, { output }, { ByteArrayInputStream(bytes) })
        }.exceptionOrNull()
        assertEquals("source read failed", error?.message)
        assertTrue(closed)
    }

    @Test fun rejectsEmptyMediaWithoutOpeningOutput() {
        var opened = false
        val error = runCatching {
            writeVerifiedMedia(byteArrayOf().inputStream(), 0,
                { opened = true; ByteArrayOutputStream() }, { bytes.inputStream() })
        }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
        assertFalse(opened)
    }
}
