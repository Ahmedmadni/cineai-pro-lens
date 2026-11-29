package com.cineai.camerapro

import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Saves captured photos/videos into the Android media library through MediaStore,
 * so exports show up in the device gallery instead of relying on browser downloads.
 * Fully local — no network, no cloud.
 */
@CapacitorPlugin(name = "MediaStoreBridge")
class MediaStorePlugin : Plugin() {

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", true))
    }

    @PluginMethod
    fun saveMedia(call: PluginCall) {
        val base64 = call.getString("data")
        val fileName = call.getString("fileName") ?: "cineai_${System.currentTimeMillis()}"
        val mimeType = call.getString("mimeType") ?: "image/jpeg"
        val isVideo = mimeType.startsWith("video")
        val album = call.getString("album") ?: "CineAI Camera Pro"

        if (base64.isNullOrEmpty()) {
            call.reject("MISSING_DATA")
            return
        }

        try {
            val bytes = Base64.decode(base64.substringAfter("base64,"), Base64.DEFAULT)
            val collection = if (isVideo) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                    MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                else MediaStore.Video.Media.EXTERNAL_CONTENT_URI
            } else {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                    MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            }

            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000)
                call.getInt("width")?.let { put(MediaStore.MediaColumns.WIDTH, it) }
                call.getInt("height")?.let { put(MediaStore.MediaColumns.HEIGHT, it) }
                if (isVideo) call.getInt("durationMs")?.let {
                    put(MediaStore.Video.Media.DURATION, it)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val base = if (isVideo) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_PICTURES
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "$base/$album")
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
            }

            val resolver = context.contentResolver
            val uri = resolver.insert(collection, values)
                ?: run { call.reject("INSERT_FAILED"); return }

            try {
                val output = resolver.openOutputStream(uri)
                    ?: throw IllegalStateException("STREAM_FAILED")
                output.use { it.write(bytes) }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    values.clear()
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                    check(resolver.update(uri, values, null, null) > 0) { "PUBLISH_FAILED" }
                }
            } catch (e: Exception) {
                // Never leave a partial or permanently pending gallery item.
                runCatching { resolver.delete(uri, null, null) }
                throw e
            }

            call.resolve(JSObject().put("uri", uri.toString()).put("fileName", fileName))
        } catch (e: Exception) {
            call.reject("SAVE_FAILED", e)
        }
    }

    @PluginMethod
    fun setKeepAwake(call: PluginCall) {
        (activity as? MainActivity)?.setKeepAwake(call.getBoolean("enabled", false) == true)
        call.resolve()
    }
}
