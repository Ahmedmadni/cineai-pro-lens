package com.cineai.camerapro

import java.io.File
import java.util.UUID

/** Only a successful capture callback may promote a staging file. */
internal class RawPendingStore(private val folder: File) {
    private val completedName = Regex("cineai-[0-9a-f-]{36}\\.(dng|jpg)")
    private val stagedName = Regex("cineai-[0-9a-f-]{36}\\.capture\\.(dng|jpg)")
    data class CapturePair(val raw: File, val jpeg: File?)
    fun newCapture(): File = newPair(false).raw
    fun newPair(includeJpeg: Boolean): CapturePair {
        check(folder.isDirectory || folder.mkdirs())
        val name = "cineai-${UUID.randomUUID()}"
        return CapturePair(File(folder, "$name.capture.dng"), if (includeJpeg) File(folder, "$name.capture.jpg") else null)
    }
    fun markComplete(file: File): File {
        require(file.canonicalFile.parentFile == folder.canonicalFile)
        require(stagedName.matches(file.name) && file.isFile && file.length() > 0)
        val target = File(folder, file.name.replace(".capture.", "."))
        require(completedName.matches(target.name) && !target.exists())
        check(file.renameTo(target))
        return target
    }
    fun isCompleted(file: File): Boolean =
        file.canonicalFile.parentFile == folder.canonicalFile && completedName.matches(file.name) &&
            file.isFile && file.length() > 0
    fun completed(): List<File> = folder.listFiles()?.filter(::isCompleted)?.sortedWith(compareBy<File> { it.lastModified() }.thenBy { it.name }).orEmpty()
    fun removeCompleted(file: File) { if (isCompleted(file)) file.delete() }
}
