package com.cineai.camerapro

import android.content.ContentResolver
import android.content.ContentUris
import android.content.ContentValues
import android.net.Uri
import android.provider.MediaStore
import androidx.annotation.RequiresApi
import java.io.File

/** Publish an already completed RAW/JPEG capture, retaining its source for the caller. */
@RequiresApi(29)
@Synchronized // Serialize lookup, allocation and verified publication within this process.
internal fun publishCompletedRawMedia(
    resolver: ContentResolver,
    ownerPackage: String,
    file: File,
    exportName: String,
    album: String = "CineAI Camera Pro"
): Uri {
    require(file.isFile && file.length() > 0) { "EMPTY_MEDIA" }
    require(exportName.isNotBlank() && File(exportName).name == exportName)
    val expectedBytes = file.length()
    val mime = when (file.extension.lowercase(java.util.Locale.ROOT)) {
        "jpg", "jpeg" -> "image/jpeg"
        "dng" -> "image/x-adobe-dng"
        else -> error("UNSUPPORTED_RAW_FORMAT")
    }
    val relativePath = checkNotNull(mediaStoreRelativePath(false, album))
    val collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    val columns = arrayOf(MediaStore.Images.Media._ID, MediaStore.Images.Media.SIZE, MediaStore.Images.Media.DISPLAY_NAME)
    val selection = "(${MediaStore.Images.Media.DISPLAY_NAME} = ? OR ${MediaStore.Images.Media.DISPLAY_NAME} LIKE ?) AND ${MediaStore.Images.Media.RELATIVE_PATH} = ? AND ${MediaStore.Images.Media.IS_PENDING} = 0 AND ${MediaStore.Images.Media.OWNER_PACKAGE_NAME} = ?"
    val stem = exportName.substringBeforeLast('.')
    val extension = exportName.substringAfterLast('.')
    val recoveryPattern = Regex(Regex.escape(stem) + "-recovered-([1-9][0-9]{0,2})" + Regex.escape(".$extension"))
    val args = arrayOf(exportName, "$stem-recovered-%.$extension", "$relativePath/", ownerPackage)
    val occupied = mutableSetOf<Int>()
    // Inspect the whole name family before selecting a free slot: deletion of an earlier
    // gallery row must not hide an identical recovered copy at a higher index.
    val existing = checkNotNull(resolver.query(collection, columns, selection, args, null)) {
        "MEDIA_LOOKUP_FAILED"
    }.use { cursor ->
        while (cursor.moveToNext()) {
            val name = cursor.getString(2)
            val attempt = if (name == exportName) 0
                else recoveryPattern.matchEntire(name)?.groupValues?.get(1)?.toIntOrNull() ?: continue
            occupied.add(attempt)
            if (cursor.getLong(1) == expectedBytes) {
                val candidate = ContentUris.withAppendedId(collection, cursor.getLong(0))
                if (resolver.openInputStream(candidate)?.let { sameRawBytes(file, it) } == true) return@use candidate
            }
        }
        null
    }
    if (existing != null) return existing
    val attempt = checkNotNull((0..999).firstOrNull { it !in occupied }) { "NO_SAFE_EXPORT_NAME" }
    val chosenName = if (attempt == 0) exportName else "$stem-recovered-$attempt.$extension"
    val values = ContentValues().apply {
        put(MediaStore.Images.Media.DISPLAY_NAME, chosenName)
        put(MediaStore.Images.Media.MIME_TYPE, mime)
        put(MediaStore.Images.Media.RELATIVE_PATH, relativePath)
        put(MediaStore.Images.Media.IS_PENDING, 1)
    }
    return file.inputStream().use { input ->
        val uri = resolver.insert(mediaStoreCollection(false), values) ?: error("MEDIA_INSERT_FAILED")
        completeMediaStoreExport(resolver, uri, input, expectedBytes)
        uri
    }
}
