package com.cineai.camerapro

import java.io.File
import java.util.UUID

/** An unfinished capture stays .capture.dng; only a successful capture callback can promote it. */
internal class RawPendingStore(private val folder: File) {
    private val completedName = Regex("cineai-[0-9a-f-]{36}\\.dng")
    fun newCapture(): File {
        check(folder.isDirectory || folder.mkdirs())
        return File(folder, "cineai-${UUID.randomUUID()}.capture.dng")
    }
    fun markComplete(file: File): File {
        require(file.canonicalFile.parentFile == folder.canonicalFile)
        require(file.name.endsWith(".capture.dng") && file.isFile && file.length() > 0)
        val target = File(folder, file.name.removeSuffix(".capture.dng") + ".dng")
        require(completedName.matches(target.name) && !target.exists())
        check(file.renameTo(target))
        return target
    }
    fun isCompleted(file: File): Boolean =
        file.canonicalFile.parentFile == folder.canonicalFile && completedName.matches(file.name) &&
            file.isFile && file.length() > 0
    fun completed(): List<File> = folder.listFiles()?.filter(::isCompleted)?.sortedBy { it.lastModified() }.orEmpty()
    fun removeCompleted(file: File) { if (isCompleted(file)) file.delete() }
}
