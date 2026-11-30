package com.cineai.camerapro

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.ColorSpace
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import kotlin.math.sqrt

/** A separate, bounded SDR JPEG derivative; never alters the original URI. */
internal object NativeLutExport {
    fun save(context: Context, original: Uri, lut: NativeLut) {
        require(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val resolver = context.contentResolver
        val bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, original)) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            decoder.isMutableRequired = true
            decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB))
            val w = info.size.width
            val h = info.size.height
            val scale = sqrt(8_000_000.0 / (w.toDouble() * h)).coerceAtMost(1.0)
            if (scale < 1.0) {
                val targetW = (w * scale).toInt().coerceIn(1, 8_000_000)
                val targetH = (h * scale).toInt().coerceIn(1, 8_000_000 / targetW)
                decoder.setTargetSize(targetW, targetH)
            }
        }
        try {
            val row = IntArray(bitmap.width)
            for (y in 0 until bitmap.height) {
                bitmap.getPixels(row, 0, row.size, 0, y, row.size, 1)
                for (x in row.indices) row[x] = lut.apply(row[x])
                bitmap.setPixels(row, 0, row.size, 0, y, row.size, 1)
            }
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, "cineai-lut-${java.util.UUID.randomUUID()}.jpg")
                put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CineAI Camera Pro")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
            val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: error("LUT_INSERT")
            var published = false
            try {
                val out = resolver.openOutputStream(uri, "w") ?: error("LUT_OPEN")
                out.use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 95, it)) }
                check(resolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null) == 1)
                published = true
            } finally {
                if (!published) runCatching { resolver.delete(uri, null, null) }
            }
        } finally { bitmap.recycle() }
    }
}
