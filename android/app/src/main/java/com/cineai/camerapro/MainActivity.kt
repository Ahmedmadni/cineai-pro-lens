package com.cineai.camerapro

import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity

/**
 * CineAI Camera Pro — native Android shell.
 *
 * Responsibilities kept intentionally thin: the React/TypeScript camera app
 * remains the whole experience. This activity only provides
 *  - immersive, cutout-aware fullscreen,
 *  - hardware accelerated WebView with media/camera capture enabled,
 *  - auto-granting of already-OS-approved camera/mic to the WebView,
 *  - a MediaStore bridge plugin for gallery export.
 */
class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        // Register native bridge plugins BEFORE super.onCreate().
        registerPlugin(MediaStorePlugin::class.java)
        super.onCreate(savedInstanceState)

        configureImmersive()
        configureWebView()
    }

    /** Edge-to-edge preview area, drawing behind status/nav bars and display cutouts. */
    private fun configureImmersive() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.navigationBars())
        window.decorView.setBackgroundColor(0xFF0B0B0D.toInt())
    }

    private fun configureWebView() {
        val webView = bridge.webView ?: return
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            // No arbitrary file/content access — the app only loads its bundled assets.
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportZoom(false)
            builtInZoomControls = false
        }
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.setBackgroundColor(0xFF0B0B0D.toInt())

        // Grant camera/mic to our own bundled origin once Android has granted them
        // to the app. Runtime permission prompting itself is handled from JS.
        val delegate = webView.webChromeClient
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val allowed = request.resources.filter {
                        it == PermissionRequest.RESOURCE_VIDEO_CAPTURE ||
                            it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                    }.toTypedArray()
                    if (allowed.isNotEmpty()) request.grant(allowed) else request.deny()
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                delegate?.onPermissionRequestCanceled(request)
            }
        }
    }

    /** Keep the screen awake while the JS layer asks for it (recording/processing). */
    fun setKeepAwake(enabled: Boolean) {
        runOnUiThread {
            if (enabled) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }
}
