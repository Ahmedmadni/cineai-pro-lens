package com.cineai.camerapro

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/** Opt-in native JPEG camera. No WebView stream or internet is used here. */
class NativePhotoActivity : AppCompatActivity() {
    private lateinit var preview: PreviewView
    private lateinit var controller: LifecycleCameraController
    private lateinit var shutter: Button
    private lateinit var flip: Button
    private lateinit var status: TextView
    private var saving = false
    private var bound = false
    private var front = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        front = savedInstanceState?.getBoolean("front") ?: intent.getBooleanExtra("front", false)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.BLACK)
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        status = TextView(this).apply {
            text = "CameraX · التصوير الأصلي"
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            textSize = 14f
            setPadding(12, 12, 12, 12)
        }
        root.addView(status)
        preview = PreviewView(this).apply {
            scaleType = PreviewView.ScaleType.FIT_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
        root.addView(preview, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val controls = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
        val close = Button(this).apply { text = "رجوع"; setOnClickListener { finish() } }
        flip = Button(this).apply { text = "تبديل"; isEnabled = false; setOnClickListener { switchCamera() } }
        shutter = Button(this).apply { text = "التقاط"; isEnabled = false; setOnClickListener { takePhoto() } }
        for (button in listOf(close, shutter, flip)) controls.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(controls)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        controller = LifecycleCameraController(this).apply {
            setEnabledUseCases(androidx.camera.view.CameraController.IMAGE_CAPTURE)
            isTapToFocusEnabled = true
            isPinchToZoomEnabled = true
            imageCaptureMode = ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY
        }
        ensurePermissions()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean("front", front)
        super.onSaveInstanceState(outState)
    }

    private fun ensurePermissions() {
        val permissions = mutableListOf(Manifest.permission.CAMERA)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) permissions.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        val missing = permissions.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) bindCamera()
        else requestPermissions(missing.toTypedArray(), 100)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != 100) return
        if (grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) bindCamera()
        else status.text = "لم تُمنح أذونات الكاميرا أو الحفظ. ارجع إلى التطبيق أو الإعدادات."
    }

    private fun selector() = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA

    private fun bindCamera() {
        if (bound || isFinishing || isDestroyed) return
        try {
            controller.cameraSelector = selector()
            controller.bindToLifecycle(this)
            preview.controller = controller
            bound = true
            preview.previewStreamState.observe(this) { state ->
                val streaming = state == PreviewView.StreamState.STREAMING
                shutter.isEnabled = streaming && !saving
                flip.isEnabled = !saving
                if (streaming && !saving) status.text = "CameraX · اضغط للتركيز أو قرّب بإصبعين"
            }
        } catch (e: Exception) {
            status.text = "تعذر تشغيل الكاميرا الأصلية. يمكنك الرجوع للمحرك السابق."
            controller.unbind()
        }
    }

    private fun switchCamera() {
        if (!bound || saving) return
        val old = front
        try {
            front = !front
            controller.cameraSelector = selector()
            shutter.isEnabled = false
        } catch (e: Exception) {
            front = old
            runCatching { controller.cameraSelector = selector() }
            status.text = "الكاميرا الأخرى غير متاحة"
        }
    }

    private fun takePhoto() {
        if (!bound || saving || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
        saving = true
        shutter.isEnabled = false
        flip.isEnabled = false
        status.text = "جارٍ حفظ الصورة…"
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, "cineai-native-${System.currentTimeMillis()}.jpg")
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CineAI Camera Pro")
        }
        val output = ImageCapture.OutputFileOptions.Builder(contentResolver, MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values).build()
        try {
            controller.takePicture(output, ContextCompat.getMainExecutor(this), object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(result: ImageCapture.OutputFileResults) {
                    finishSave(if (result.savedUri != null) "تم الحفظ في معرض الهاتف" else "لم يُؤكد حفظ الصورة")
                }
                override fun onError(exception: ImageCaptureException) {
                    finishSave("تعذر التقاط الصورة أو حفظها")
                }
            })
        } catch (e: Exception) { finishSave("تعذر التقاط الصورة") }
    }

    private fun finishSave(message: String) {
        if (isFinishing || isDestroyed) return
        saving = false
        status.text = message
        shutter.isEnabled = preview.previewStreamState.value == PreviewView.StreamState.STREAMING
        flip.isEnabled = bound
    }

    override fun onDestroy() {
        if (::controller.isInitialized) controller.unbind()
        super.onDestroy()
    }
}
