package com.cineai.camerapro

import java.io.ByteArrayInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class RawPendingStoreTest {
    @get:Rule val folder = TemporaryFolder()
    private fun tiff(order: ByteOrder = ByteOrder.LITTLE_ENDIAN) = ByteBuffer.allocate(26).order(order).apply {
        putShort(if (order == ByteOrder.LITTLE_ENDIAN) 0x4949.toShort() else 0x4d4d.toShort())
        putShort(42); putInt(8); putShort(1); putShort(256); putShort(4); putInt(1); putInt(10); putInt(0)
    }.array()
    @Test fun callbackConfirmedContainerIsPromoted() {
        val store = RawPendingStore(folder.root)
        for (order in listOf(ByteOrder.LITTLE_ENDIAN, ByteOrder.BIG_ENDIAN)) {
            val capture = store.newCapture()
            capture.writeBytes(tiff(order))
            assertFalse(store.isCompleted(capture))
            val ready = store.markComplete(capture)
            assertTrue(store.isCompleted(ready))
            assertTrue(ready.name.endsWith(".ready.dng"))
            assertFalse(store.exportName(ready).contains(".ready."))
        }
    }
    @Test fun malformedAndTruncatedFilesRemainStaged() {
        val store = RawPendingStore(folder.root)
        for (bytes in listOf(byteArrayOf(1,2,3),tiff().copyOf(14))) {
            val file = store.newCapture()
            file.writeBytes(bytes)
            assertTrue(runCatching { store.markComplete(file) }.isFailure)
            assertTrue(file.exists())
        }
        assertTrue(store.completed().isEmpty())
    }
    @Test fun legacyFilesAreNeverAutomaticallyPublishedOrRemoved() {
        val store = RawPendingStore(folder.root)
        val file = java.io.File(folder.root,"cineai-12345678-1234-1234-1234-123456789abc.dng")
        file.writeBytes(tiff())
        assertFalse(store.isCompleted(file))
        assertFalse(store.removeCompleted(file))
        assertTrue(file.exists())
    }
    @Test fun pairRequiresJpegBoundariesAndRecoversIndependently() {
        val store = RawPendingStore(folder.root)
        val pair = store.newPair(true)
        val jpeg = requireNotNull(pair.jpeg)
        jpeg.writeBytes(byteArrayOf(-1,-40,0))
        assertTrue(runCatching { store.markComplete(jpeg) }.isFailure)
        jpeg.writeBytes(byteArrayOf(-1,-40,0,-1,-39))
        val ready = store.markComplete(jpeg)
        assertEquals(listOf(ready),store.completed())
        assertFalse(store.isCompleted(pair.raw))
    }
    @Test fun sameLengthDoesNotProveIdentity() {
        val file = folder.newFile()
        val bytes = ByteArray(150001) { (it % 251).toByte() }
        file.writeBytes(bytes)
        assertTrue(sameRawBytes(file,ByteArrayInputStream(bytes)))
        val modified = bytes.clone()
        modified[70000] = 0
        assertFalse(sameRawBytes(file,ByteArrayInputStream(modified)))
        assertFalse(sameRawBytes(file,ByteArrayInputStream(bytes.copyOf(100))))
        assertFalse(sameRawBytes(file,ByteArrayInputStream(bytes+byteArrayOf(1))))
    }
}
