package com.cineai.camerapro

import android.net.Uri
import android.os.Build
import android.provider.MediaStore

/** Keep the production media collection and public folder mapping in one testable place. */
internal fun mediaStoreCollection(isVideo: Boolean, sdkInt: Int = Build.VERSION.SDK_INT): Uri =
    when {
        isVideo && sdkInt >= Build.VERSION_CODES.Q ->
            MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        isVideo -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        sdkInt >= Build.VERSION_CODES.Q ->
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        else -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    }

internal fun mediaStoreRelativePath(
    isVideo: Boolean,
    album: String,
    sdkInt: Int = Build.VERSION.SDK_INT
): String? {
    if (sdkInt < Build.VERSION_CODES.Q) return null
    val safeAlbum = album.replace('/', '_').replace('\\\\', '_')
    val base = if (isVideo) android.os.Environment.DIRECTORY_MOVIES
        else android.os.Environment.DIRECTORY_PICTURES
    return "$base/$safeAlbum"
}
