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
    @Test fun pairSharesNameAndCanCompleteInEitherOrder() {
        val store = RawPendingStore(folder.root)
        val pair = store.newPair(true)
        val jpeg = requireNotNull(pair.jpeg)
        assertEquals(pair.raw.name.substringBefore(".capture."), jpeg.name.substringBefore(".capture."))
        pair.raw.writeText("raw")
        jpeg.writeText("jpeg")
        val completedJpeg = store.markComplete(jpeg)
        assertEquals(listOf(completedJpeg), store.completed())
        val completedRaw = store.markComplete(pair.raw)
        assertEquals(setOf(completedJpeg, completedRaw), store.completed().toSet())
    }
    @Test fun incompletePartnerDoesNotPreventRecovery() {
        val store = RawPendingStore(folder.root)
        val pair = store.newPair(true)
        pair.raw.writeText("raw")
        val complete = store.markComplete(pair.raw)
        assertEquals(listOf(complete), store.completed())
        assertFalse(store.isCompleted(requireNotNull(pair.jpeg)))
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
