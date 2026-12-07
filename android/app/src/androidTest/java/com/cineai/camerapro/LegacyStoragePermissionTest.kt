package com.cineai.camerapro

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.SystemClock
import android.util.Base64
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.GrantPermissionRule
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import java.util.regex.Pattern
import org.json.JSONObject
import org.json.JSONTokener
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Real API 28 system permission dialog and Capacitor bridge callbacks.
 * Run each case on a fresh app permission state, before any storage grant rule.
 */
@RunWith(AndroidJUnit4::class)
@SdkSuppress(minSdkVersion = 28, maxSdkVersion = 28)
class LegacyStoragePermissionTest {
    @get:Rule val cameraPermissions = GrantPermissionRule.grant(
        Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO
    )

    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val app = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)

    @Test fun stagedDenialThenCompatibilityGrant() {
        exercise("saveStagedMedia", "saveMedia")
    }

    @Test fun compatibilityDenialThenStagedGrant() {
        exercise("saveMedia", "saveStagedMedia")
    }

    private fun evaluate(scenario: ActivityScenario<MainActivity>, js: String, phase: String, timeoutMs: Long = 30000): String {
        val answer = AtomicReference<String>()
        val latch = CountDownLatch(1)
        scenario.onActivity { activity ->
            activity.bridge.webView.evaluateJavascript(js) {
                answer.set(it)
                latch.countDown()
            }
        }
        check(latch.await(timeoutMs, TimeUnit.MILLISECONDS)) { "WebView evaluation timed out during $phase after ${timeoutMs}ms" }
        return checkNotNull(answer.get())
    }

    private fun awaitJs(scenario: ActivityScenario<MainActivity>, expression: String, phase: String, expected: (String) -> Boolean): String {
        val deadline = SystemClock.elapsedRealtime() + 60000
        while (SystemClock.elapsedRealtime() < deadline) {
            val remaining = (deadline - SystemClock.elapsedRealtime()).coerceAtLeast(1L)
            val value = evaluate(scenario, expression, phase, minOf(remaining, 30000L))
            if (expected(value)) return value
            SystemClock.sleep(100)
        }
        error("Timed out waiting for JavaScript during $phase")
    }

    private fun choosePermission(allow: Boolean) {
        val id = if (allow) "permission_allow_button" else "permission_deny_button"
        val selector = By.res(Pattern.compile("(com\\.android\\.packageinstaller|com\\.google\\.android\\.packageinstaller):id/" + id))
        val button = checkNotNull(device.wait(Until.findObject(selector), 15000)) {
            "Expected Android 9 storage permission dialog button: " + id
        }
        button.click()
    }

    private fun invoke(scenario: ActivityScenario<MainActivity>, method: String, args: JSONObject, allow: Boolean): JSONObject {
        val key = "__cineaiPermissionResult_" + UUID.randomUUID().toString().replace("-", "")
        val slot = "window[" + JSONObject.quote(key) + "]"
        val js = """
            (function(){
              $slot = null;
              window.Capacitor.nativePromise("MediaStoreBridge", ${JSONObject.quote(method)}, $args)
                .then(function(result){ $slot = JSON.stringify({ok:true, uri:result.uri}); },
                      function(error){ $slot = JSON.stringify({ok:false, message:String(error.message || error)}); });
              return true;
            })()
        """.trimIndent()
        assertEquals("true", evaluate(scenario, js, "invoke $method (allow=$allow)"))
        choosePermission(allow)
        val raw = awaitJs(scenario, slot, "permission callback $method (allow=$allow)") { it != "null" }
        return JSONObject(JSONTokener(raw).nextValue() as String)
    }

    private fun exercise(deniedMethod: String, grantedMethod: String) {
        assertEquals("Fresh storage permission state required", PackageManager.PERMISSION_DENIED,
            app.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE))
        val id = UUID.randomUUID().toString()
        val name = "cineai-permission-test-" + id + ".jpg"
        val bitmap = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888)
        val bytes = try {
            bitmap.eraseColor(0xff286eb4.toInt())
            ByteArrayOutputStream().use {
                check(bitmap.compress(Bitmap.CompressFormat.JPEG, 95, it))
                it.toByteArray()
            }
        } finally { bitmap.recycle() }
        val staged = File(app.cacheDir, "cineai-export-" + id + ".tmp")
        staged.writeBytes(bytes)
        val options = JSONObject()
            .put("fileName", name)
            .put("mimeType", "image/jpeg")
            .put("stagedName", staged.name)
            .put("expectedBytes", bytes.size.toString())
            .put("data", Base64.encodeToString(bytes, Base64.NO_WRAP))
        var published: Uri? = null
        try {
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                awaitJs(scenario, "typeof window.Capacitor !== 'undefined' && typeof window.Capacitor.nativePromise === 'function'", "initial Capacitor readiness") { it == "true" }
                val denied = invoke(scenario, deniedMethod, options, false)
                assertFalse(denied.toString(), denied.getBoolean("ok"))
                assertEquals("STORAGE_PERMISSION_DENIED", denied.getString("message"))
                assertEquals(PackageManager.PERMISSION_DENIED,
                    app.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE))
                assertArrayEquals("Denied export must retain staged source", bytes, staged.readBytes())

                val granted = invoke(scenario, grantedMethod, options, true)
                assertTrue(granted.toString(), granted.getBoolean("ok"))
                val uri = Uri.parse(granted.getString("uri"))
                published = uri
                assertEquals(PackageManager.PERMISSION_GRANTED,
                    app.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE))
                assertEquals("content", uri.scheme)
                assertArrayEquals(bytes, checkNotNull(app.contentResolver.openInputStream(uri)).use { it.readBytes() })
                assertArrayEquals(bytes, staged.readBytes())
            }
        } finally {
            try { published?.let { app.contentResolver.delete(it, null, null) } }
            finally { staged.delete() }
        }
    }
}
