package com.cineai.camerapro

import java.io.File
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class LegacyRawExportTest {
    @get:Rule val folder = TemporaryFolder()

    @Test fun recoversWithoutOverwritingTruncatedOrDifferentFiles() {
        val source = folder.newFile("original.dng").apply { writeBytes(byteArrayOf(1, 2, 3, 4)) }
        val output = folder.newFolder("export")
        val first = publishLegacyRaw(source, output, "capture.dng")
        assertArrayEquals(source.readBytes(), first.readBytes())
        assertEquals(first, publishLegacyRaw(source, output, "capture.dng"))
        first.writeBytes(byteArrayOf(1, 2))
        val second = publishLegacyRaw(source, output, "capture.dng")
        assertEquals("capture-recovered-1.dng", second.name)
        assertArrayEquals(byteArrayOf(1, 2), first.readBytes())
        assertEquals(second, publishLegacyRaw(source, output, "capture.dng"))
        second.writeBytes(byteArrayOf(4, 3, 2, 1))
        val third = publishLegacyRaw(source, output, "capture.dng")
        assertEquals("capture-recovered-2.dng", third.name)
        assertArrayEquals(byteArrayOf(4, 3, 2, 1), second.readBytes())
        assertArrayEquals(source.readBytes(), third.readBytes())
        assertTrue(source.exists())
    }

    @Test fun verifiesLargeFilesAcrossComparisonBufferBoundaries() {
        val bytes = ByteArray(150001) { (it % 251).toByte() }
        val source = folder.newFile("large.dng").apply { writeBytes(bytes) }
        val output = folder.newFolder("large-export")
        val first = publishLegacyRaw(source, output, "large.dng")
        val changed = bytes.clone().apply { this[70000] = (this[70000] + 1).toByte() }
        first.writeBytes(changed)
        val recovered = publishLegacyRaw(source, output, "large.dng")
        assertNotEquals(first, recovered)
        assertArrayEquals(changed, first.readBytes())
        assertArrayEquals(bytes, recovered.readBytes())
        assertEquals(recovered, publishLegacyRaw(source, output, "large.dng"))
        assertArrayEquals(bytes, source.readBytes())
    }

    @Test fun failedExportPreservesSourceAndExistingDestination() {
        val source = folder.newFile("original.dng").apply { writeBytes(byteArrayOf(1, 2, 3)) }
        val blocked = folder.newFile("blocked").apply { writeText("keep") }
        assertTrue(runCatching { publishLegacyRaw(source, blocked, "capture.dng") }.isFailure)
        assertEquals("keep", blocked.readText())
        assertArrayEquals(byteArrayOf(1, 2, 3), source.readBytes())
    }

    @Test fun rejectsPathTraversal() {
        val source = folder.newFile("original.dng")
        val output = folder.newFolder("export")
        assertTrue(runCatching { publishLegacyRaw(source, output, "../escape.dng") }.isFailure)
    }
}
