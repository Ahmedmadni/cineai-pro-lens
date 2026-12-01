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

    @Test fun rejectsPathTraversal() {
        val source = folder.newFile("original.dng")
        val output = folder.newFolder("export")
        assertTrue(runCatching { publishLegacyRaw(source, output, "../escape.dng") }.isFailure)
    }
}
