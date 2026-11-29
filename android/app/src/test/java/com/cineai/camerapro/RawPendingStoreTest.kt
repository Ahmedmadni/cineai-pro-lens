package com.cineai.camerapro

import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class RawPendingStoreTest {
    @get:Rule val folder = TemporaryFolder()
    @Test fun unfinishedCaptureNeverAppearsInRecovery() {
        val store = RawPendingStore(folder.root)
        val capture = store.newCapture()
        capture.writeBytes(byteArrayOf(1,2,3))
        assertTrue(store.completed().isEmpty())
        val complete = store.markComplete(capture)
        assertEquals(listOf(complete), RawPendingStore(folder.root).completed())
        assertFalse(capture.exists())
        assertEquals(3L, complete.length())
    }
    @Test fun emptyAndOutsideFilesCannotBePromoted() {
        val store = RawPendingStore(folder.newFolder())
        val capture = store.newCapture()
        capture.createNewFile()
        assertTrue(runCatching { store.markComplete(capture) }.isFailure)
        val outside = folder.newFile("outside.capture.dng")
        outside.writeText("data")
        assertTrue(runCatching { store.markComplete(outside) }.isFailure)
    }
    @Test fun cleanupOnlyRemovesCompletedOwnedFiles() {
        val store = RawPendingStore(folder.root)
        val capture = store.newCapture()
        capture.writeText("data")
        store.removeCompleted(capture)
        assertTrue(capture.exists())
        val complete = store.markComplete(capture)
        store.removeCompleted(complete)
        assertTrue(store.completed().isEmpty())
    }
}
