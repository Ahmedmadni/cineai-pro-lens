package com.cineai.camerapro

import android.Manifest
import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Build
import android.provider.MediaStore
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SdkSuppress
import androidx.test.rule.GrantPermissionRule
import androidx.test.platform.app.InstrumentationRegistry
import java.io.ByteArrayOutputStream
import java.util.UUID
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Exercise legacy MediaStore without modern scoped-storage columns. */
@RunWith(AndroidJUnit4::class)
@SdkSuppress(minSdkVersion = 24, maxSdkVersion = 28)
class LegacyMediaPublicationTest {
    @get:Rule val storage = GrantPermissionRule.grant(Manifest.permission.WRITE_EXTERNAL_STORAGE)

    @Test fun legacyJpegPublicationRetainsExactBytes() {
        val resolver = InstrumentationRegistry.getInstrumentation().targetContext.contentResolver
        assertTrue(Build.VERSION.SDK_INT in 24..28)
        assertEquals(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, mediaStoreCollection(false))
        assertNull(mediaStoreRelativePath(false, "CineAI-Tests"))
        val bitmap = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888)
        val bytes = try {
            bitmap.eraseColor(0xff286eb4.toInt())
            ByteArrayOutputStream().use {
                check(bitmap.compress(Bitmap.CompressFormat.JPEG, 95, it))
                it.toByteArray()
            }
        } finally { bitmap.recycle() }
        val name = "cineai-legacy-test-${UUID.randomUUID()}.jpg"
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
        }
        val uri = checkNotNull(resolver.insert(mediaStoreCollection(false), values))
        try {
            bytes.inputStream().use { completeMediaStoreExport(resolver, uri, it, bytes.size.toLong()) }
            assertArrayEquals(bytes, checkNotNull(resolver.openInputStream(uri)).use { it.readBytes() })
        } finally { resolver.delete(uri, null, null) }
    }
}
