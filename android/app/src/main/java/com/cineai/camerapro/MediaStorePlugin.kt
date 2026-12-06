package com.cineai.camerapro

import android.Manifest
import android.content.ContentValues
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.PermissionState
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.io.InputStream

/** Publishes local media through MediaStore, streaming from an app-private cache file. */
@CapacitorPlugin(name = "MediaStoreBridge", permissions = [
    Permission(alias = "legacyStorage", strings = [Manifest.permission.WRITE_EXTERNAL_STORAGE])
])
class MediaStorePlugin : Plugin() {

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", true))
    }

    @PluginMethod
    fun saveStagedMedia(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            getPermissionState("legacyStorage") != PermissionState.GRANTED) {
            requestPermissionForAlias("legacyStorage", call, "legacySaveCallback")
            return
        }
        publishStaged(call)
    }

    @PermissionCallback
    private fun legacySaveCallback(call: PluginCall) {
        if (getPermissionState("legacyStorage") != PermissionState.GRANTED) {
            call.reject("STORAGE_PERMISSION_DENIED")
            return
        }
        publishStaged(call)
    }

    private fun publishStaged(call: PluginCall) {
        val name = call.getString("stagedName") ?: ""
        if (!Regex("cineai-export-[a-f0-9-]{36}\\.tmp").matches(name)) {
            call.reject("INVALID_STAGED_FILE")
            return
        }
        try {
            val file = File(context.cacheDir, name).canonicalFile
            check(file.parentFile == context.cacheDir.canonicalFile && file.isFile && file.length() > 0) { "INVALID_STAGED_FILE" }
            val expected = call.getString("expectedBytes")?.toLongOrNull()
            check(expected != null && expected == file.length()) { "INCOMPLETE_STAGED_FILE" }
            file.inputStream().use { publish(call, it, expected) }
        } catch (e: Exception) {
            call.reject("SAVE_FAILED", e)
        }
    }

    // Compatibility for older web bundles. New clients always use staged files.
    @PluginMethod
    fun saveMedia(call: PluginCall) {
        val data = call.getString("data")
        if (data.isNullOrEmpty()) { call.reject("MISSING_DATA"); return }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            getPermissionState("legacyStorage") != PermissionState.GRANTED) {
            requestPermissionForAlias("legacyStorage", call, "legacyCompatibilitySaveCallback")
            return
        }
        publishCompatibilityMedia(call)
    }

    @PermissionCallback
    private fun legacyCompatibilitySaveCallback(call: PluginCall) {
        if (getPermissionState("legacyStorage") != PermissionState.GRANTED) {
            call.reject("STORAGE_PERMISSION_DENIED")
            return
        }
        publishCompatibilityMedia(call)
    }

    private fun publishCompatibilityMedia(call: PluginCall) {
        val data = call.getString("data")
        if (data.isNullOrEmpty()) { call.reject("MISSING_DATA"); return }
        try {
            val decoded = Base64.decode(data.substringAfter("base64,"), Base64.DEFAULT)
            decoded.inputStream().use { publish(call, it, decoded.size.toLong()) }
        } catch (e: Exception) { call.reject("SAVE_FAILED", e) }
    }

    private fun publish(call: PluginCall, input: InputStream, expectedBytes: Long) {
        require(expectedBytes > 0) { "EMPTY_MEDIA" }
        val fileName = call.getString("fileName") ?: "cineai_${System.currentTimeMillis()}"
        val mimeType = call.getString("mimeType") ?: "image/jpeg"
        val isVideo = mimeType.startsWith("video/")
        check(isVideo || mimeType.startsWith("image/")) { "UNSUPPORTED_MEDIA_TYPE" }
        val album = (call.getString("album") ?: "CineAI Camera Pro").replace('/', '_').replace('\\', '_')
        val collection = mediaStoreCollection(isVideo)
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, fileName.replace('/', '_').replace('\\', '_'))
            put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
            put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000)
            call.getInt("width")?.let { put(MediaStore.MediaColumns.WIDTH, it) }
            call.getInt("height")?.let { put(MediaStore.MediaColumns.HEIGHT, it) }
            if (isVideo) call.getInt("durationMs")?.let { put(MediaStore.Video.Media.DURATION, it) }
            mediaStoreRelativePath(isVideo, album)?.let { relativePath ->
                put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(collection, values) ?: error("INSERT_FAILED")
        completeMediaStoreExport(resolver, uri, input, expectedBytes)
        call.resolve(JSObject().put("uri", uri.toString()).put("fileName", fileName))
    }

    @PluginMethod
    fun setKeepAwake(call: PluginCall) {
        (activity as? MainActivity)?.setKeepAwake(call.getBoolean("enabled", false) == true)
        call.resolve()
    }
}
