package com.cineai.camerapro

import java.io.DataInputStream
import java.io.File
import java.io.InputStream
import java.io.RandomAccessFile
import java.util.UUID

/** Promote only a callback-confirmed capture with plausible container boundaries. */
internal class RawPendingStore(private val folder: File) {
    private val stem = "cineai-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
    private val completedName = Regex("$stem\\.ready\\.(dng|jpg)")
    private val stagedName = Regex("$stem\\.capture\\.(dng|jpg)")
    data class CapturePair(val raw: File, val jpeg: File?)
    fun newCapture(): File = newPair(false).raw
    fun newPair(includeJpeg: Boolean): CapturePair {
        check(folder.isDirectory || folder.mkdirs())
        val name = "cineai-${UUID.randomUUID()}"
        return CapturePair(File(folder, "$name.capture.dng"), if (includeJpeg) File(folder, "$name.capture.jpg") else null)
    }
    private fun owned(file: File): Boolean = file.canonicalFile.parentFile == folder.canonicalFile && file.canonicalFile.name == file.name
    fun markComplete(file: File): File {
        require(owned(file) && stagedName.matches(file.name) && plausible(file))
        val target = File(folder, file.name.replace(".capture.", ".ready."))
        require(completedName.matches(target.name) && !target.exists())
        check(file.renameTo(target))
        return target
    }
    fun isCompleted(file: File): Boolean = runCatching {
        owned(file) && completedName.matches(file.name) && plausible(file)
    }.getOrDefault(false)
    fun completed(): List<File> = folder.listFiles()?.filter(::isCompleted)?.sortedWith(compareBy<File> { it.lastModified() }.thenBy { it.name }).orEmpty()
    fun removeCompleted(file: File): Boolean = isCompleted(file) && file.delete()
    fun exportName(file: File): String {
        require(isCompleted(file))
        return file.name.replace(".ready.", ".")
    }
    private fun plausible(file: File): Boolean {
        if (!file.isFile) return false
        return RandomAccessFile(file, "r").use { input ->
            val size = input.length()
            when (file.extension) {
                "jpg" -> {
                    if (size < 4 || input.readUnsignedShort() != 0xffd8) false
                    else { input.seek(size - 2); input.readUnsignedShort() == 0xffd9 }
                }
                "dng" -> {
                    if (size < 14) false else {
                        val order = input.readUnsignedShort()
                        val magic = input.readUnsignedShort()
                        val offset = input.readInt()
                        val firstIfd = when (order) {
                            0x4949 -> Integer.reverseBytes(offset).toLong() and 0xffffffffL
                            0x4d4d -> offset.toLong() and 0xffffffffL
                            else -> -1L
                        }
                        val validMagic = (order == 0x4949 && magic == 0x2a00) || (order == 0x4d4d && magic == 42)
                        if (!validMagic || firstIfd < 8 || firstIfd > size - 6) false else {
                            input.seek(firstIfd)
                            val count = input.readUnsignedShort()
                            val entries = if (order == 0x4949) ((count and 255) shl 8) or (count ushr 8) else count
                            entries > 0 && firstIfd + 2L + entries * 12L + 4L <= size
                        }
                    }
                }
                else -> false
            }
        }
    }
}

/** Exact bounded-memory comparison; equal byte counts alone do not prove identity. */
internal fun sameRawBytes(file: File, source: InputStream): Boolean = runCatching {
    DataInputStream(source.buffered()).use { right ->
        DataInputStream(file.inputStream().buffered()).use { left ->
            val a = ByteArray(65536)
            val b = ByteArray(65536)
            var remaining = file.length()
            while (remaining > 0) {
                val n = minOf(remaining, a.size.toLong()).toInt()
                left.readFully(a, 0, n)
                right.readFully(b, 0, n)
                for (i in 0 until n) if (a[i] != b[i]) return@runCatching false
                remaining -= n
            }
            left.read() == -1 && right.read() == -1
        }
    }
}.getOrDefault(false)
