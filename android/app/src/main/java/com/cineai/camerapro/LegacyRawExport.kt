package com.cineai.camerapro

import java.io.File

/** Preserve existing files and recover from an interrupted legacy-storage export. */
internal fun publishLegacyRaw(file: File, folder: File, exportName: String): File {
    require(File(exportName).name == exportName && exportName.isNotBlank())
    check(folder.isDirectory || folder.mkdirs())
    val base = exportName.substringBeforeLast('.')
    val extension = exportName.substringAfterLast('.', "")
    for (attempt in 0..999) {
        val name = if (attempt == 0) exportName else "$base-recovered-$attempt.$extension"
        val destination = File(folder, name)
        if (!destination.createNewFile()) {
            if (destination.isFile && destination.length() == file.length() &&
                runCatching { sameRawBytes(file, destination.inputStream()) }.getOrDefault(false)) return destination
            continue
        }
        try {
            file.inputStream().use { input -> destination.outputStream().use { output ->
                check(input.copyTo(output) == file.length())
                output.fd.sync()
            } }
            check(sameRawBytes(file, destination.inputStream()))
            return destination
        } catch (e: Exception) {
            destination.delete()
            throw e
        }
    }
    error("No safe export filename available")
}
