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
import android.widget.SeekBar
import androidx.camera.core.TorchState
import java.util.Locale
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
    private lateinit var zoom: SeekBar
    private lateinit var zoomLabel: TextView
    private lateinit var exposure: SeekBar
    private lateinit var exposureLabel: TextView
    private lateinit var torch: Button
    private var controlGeneration = 0
    private var controlsReady = false
    private var saving = false
    private var bound = false
    private var initializing = false
    private var hasFront = false
    private var hasBack = false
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
        val adjustment = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(8, 0, 8, 0) }
        zoomLabel = TextView(this).apply { text = "Zoom"; setTextColor(Color.WHITE) }
        zoom = SeekBar(this).apply { max = 100; isEnabled = false }
        exposureLabel = TextView(this).apply { text = "EV"; setTextColor(Color.WHITE) }
        exposure = SeekBar(this).apply { isEnabled = false }
        torch = Button(this).apply { text = "المصباح"; isEnabled = false; setOnClickListener { toggleTorch() } }
        adjustment.addView(zoomLabel)
        adjustment.addView(zoom)
        adjustment.addView(exposureLabel)
        adjustment.addView(exposure)
        controls.addView(torch, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(adjustment)
        root.addView(controls)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        controller = LifecycleCameraController(this).apply {
            setEnabledUseCases(androidx.camera.view.CameraController.IMAGE_CAPTURE)
            isTapToFocusEnabled = true
            isPinchToZoomEnabled = true
            imageCaptureMode = ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY
        }
        configureControls()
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
        if (bound || initializing || isFinishing || isDestroyed) return
        initializing = true
        status.text = "جارٍ تهيئة CameraX…"
        val initialized = controller.initializationFuture
        initialized.addListener({
            initializing = false
            if (isFinishing || isDestroyed) return@addListener
            try {
                initialized.get()
                hasFront = controller.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA)
                hasBack = controller.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)
                if (!hasFront && !hasBack) {
                    status.text = "لا توجد كاميرا مدعومة"
                    return@addListener
                }
                if (front && !hasFront) front = false
                if (!front && !hasBack) front = true
                attachCamera()
            } catch (e: Exception) {
                status.text = "تعذرت تهيئة CameraX. يمكنك الرجوع للمحرك السابق."
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun attachCamera() {
        try {
            controller.cameraSelector = selector()
            controller.bindToLifecycle(this)
            preview.controller = controller
            bound = true
            preview.previewStreamState.observe(this) { state ->
                val streaming = state == PreviewView.StreamState.STREAMING
                controlsReady = streaming
                shutter.isEnabled = streaming && !saving
                flip.isEnabled = streaming && !saving && hasFront && hasBack
                refreshControls()
                if (streaming && !saving) status.text = "CameraX · اضغط للتركيز أو قرّب بإصبعين"
            }
        } catch (e: Exception) {
            status.text = "تعذر تشغيل الكاميرا الأصلية. يمكنك الرجوع للمحرك السابق."
            bound = false
            controlsReady = false
            refreshControls()
            controller.unbind()
        }
    }

    private fun switchCamera() {
        if (!bound || saving || !controlsReady || !hasFront || !hasBack) return
        val old = front
        controlGeneration++
        controlsReady = false
        refreshControls()
        shutter.isEnabled = false
        flip.isEnabled = false
        try {
            front = !front
            controller.cameraSelector = selector()
        } catch (e: Exception) {
            front = old
            runCatching { controller.cameraSelector = selector() }
            controlsReady = preview.previewStreamState.value == PreviewView.StreamState.STREAMING
            shutter.isEnabled = controlsReady
            flip.isEnabled = controlsReady && hasFront && hasBack
            refreshControls()
            status.text = "الكاميرا الأخرى غير متاحة"
        }
    }

    private fun takePhoto() {
        if (!bound || !controlsReady || saving || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
        saving = true
        shutter.isEnabled = false
        flip.isEnabled = false
        refreshControls()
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
        flip.isEnabled = bound && controlsReady && hasFront && hasBack
        refreshControls()
    }

    private fun configureControls() {
        controller.zoomState.observe(this) { state ->
            if (state != null) {
                if (!zoom.isPressed) zoom.progress = (state.linearZoom * 100).toInt()
                zoomLabel.text = String.format(Locale.US, "Zoom %.1fx", state.zoomRatio)
            }
        }
        controller.torchState.observe(this) { state ->
            torch.text = if (state == TorchState.ON) "إطفاء المصباح" else "تشغيل المصباح"
        }
        zoom.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser && controlsReady && !saving) {
                    val future = controller.setLinearZoom(progress / 100f)
                    val generation = controlGeneration
                    future.addListener({
                        if (generation == controlGeneration && !isDestroyed) {
                            runCatching { future.get() }
                        }
                    }, ContextCompat.getMainExecutor(this@NativePhotoActivity))
                }
            }
            override fun onStartTrackingTouch(bar: SeekBar) {}
            override fun onStopTrackingTouch(bar: SeekBar) {}
        })
        exposure.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser) updateExposureLabel(progress)
            }
            override fun onStartTrackingTouch(bar: SeekBar) {}
            override fun onStopTrackingTouch(bar: SeekBar) {
                if (!controlsReady || saving) return
                val state = controller.cameraInfo?.exposureState ?: return
                val control = controller.cameraControl ?: return
                if (!state.isExposureCompensationSupported) return
                val index = (state.exposureCompensationRange.lower + bar.progress)
                    .coerceIn(state.exposureCompensationRange.lower, state.exposureCompensationRange.upper)
                val generation = controlGeneration
                exposure.isEnabled = false
                val future = control.setExposureCompensationIndex(index)
                future.addListener({
                    if (generation != controlGeneration || isDestroyed) return@addListener
                    runCatching { future.get() }.onFailure { status.text = "تعذر ضبط التعريض" }
                    refreshControls()
                }, ContextCompat.getMainExecutor(this@NativePhotoActivity))
            }
        })
    }

    private fun updateExposureLabel(progress: Int) {
        val state = controller.cameraInfo?.exposureState ?: return
        val index = state.exposureCompensationRange.lower + progress
        exposureLabel.text = String.format(Locale.US, "EV %+.2f", index * state.exposureCompensationStep.toFloat())
    }

    private fun refreshControls() {
        val info = if (controlsReady) controller.cameraInfo else null
        val state = info?.exposureState
        val enabled = controlsReady && !saving && info != null
        zoom.isEnabled = enabled && controller.zoomState.value?.let { it.maxZoomRatio > it.minZoomRatio } == true
        torch.isEnabled = enabled && info?.hasFlashUnit() == true
        exposure.isEnabled = enabled && state?.isExposureCompensationSupported == true
        if (state?.isExposureCompensationSupported == true) {
            exposure.max = state.exposureCompensationRange.upper - state.exposureCompensationRange.lower
            exposure.progress = state.exposureCompensationIndex - state.exposureCompensationRange.lower
            updateExposureLabel(exposure.progress)
        } else {
            exposureLabel.text = "EV · غير متاح"
        }
    }

    private fun toggleTorch() {
        if (!controlsReady || saving || controller.cameraInfo?.hasFlashUnit() != true) return
        val generation = controlGeneration
        torch.isEnabled = false
        val future = controller.enableTorch(controller.torchState.value != TorchState.ON)
        future.addListener({
            if (generation != controlGeneration || isDestroyed) return@addListener
            runCatching { future.get() }.onFailure { status.text = "تعذر تشغيل المصباح" }
            refreshControls()
        }, ContextCompat.getMainExecutor(this))
    }

    override fun onDestroy() {
        controlGeneration++
        controlsReady = false
        if (::controller.isInitialized) {
            preview.controller = null
            controller.unbind()
        }
        super.onDestroy()
    }
}
