package com.cineai.camerapro

import android.Manifest
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CaptureRequest
import android.util.Range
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
import androidx.camera.camera2.interop.Camera2CameraControl
import androidx.camera.camera2.interop.Camera2CameraInfo
import androidx.camera.camera2.interop.CaptureRequestOptions
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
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
@OptIn(ExperimentalCamera2Interop::class)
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
    private lateinit var manualButton: Button
    private lateinit var iso: SeekBar
    private lateinit var isoLabel: TextView
    private lateinit var shutterSpeed: SeekBar
    private lateinit var shutterLabel: TextView
    private lateinit var lensInfoButton: Button
    private lateinit var lensInfoText: TextView
    private var lensInfoVisible = false
    private var isoRange: Range<Int>? = null
    private var shutterRange: Range<Long>? = null
    private var manualSupported = false
    private var manualEnabled = false
    private var manualApplying = false
    private var selectedIso = 200
    private var selectedShutterNs = 16_666_667L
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
        front = if (savedInstanceState?.containsKey("front") == true) savedInstanceState.getBoolean("front") else intent.getBooleanExtra("front", false)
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
        manualButton = Button(this).apply { text = "تفعيل التحكم اليدوي"; isEnabled = false; setOnClickListener { toggleManualExposure() } }
        isoLabel = TextView(this).apply { text = "ISO · غير متاح"; setTextColor(Color.WHITE) }
        iso = SeekBar(this).apply { max = 100; isEnabled = false }
        shutterLabel = TextView(this).apply { text = "Shutter · غير متاح"; setTextColor(Color.WHITE) }
        shutterSpeed = SeekBar(this).apply { max = 100; isEnabled = false }
        lensInfoButton = Button(this).apply { text = "معلومات الحساس والعدسة"; isEnabled = false; setOnClickListener { toggleLensInfo() } }
        lensInfoText = TextView(this).apply { text = "معلومات الكاميرا"; setTextColor(Color.WHITE); textSize = 11f; visibility = ViewGroup.GONE; setPadding(8, 6, 8, 6) }
        adjustment.addView(zoomLabel)
        adjustment.addView(zoom)
        adjustment.addView(exposureLabel)
        adjustment.addView(exposure)
        adjustment.addView(manualButton)
        adjustment.addView(isoLabel)
        adjustment.addView(iso)
        adjustment.addView(shutterLabel)
        adjustment.addView(shutterSpeed)
        adjustment.addView(lensInfoButton)
        adjustment.addView(lensInfoText)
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
        configureManualSliders()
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
                if (streaming && !saving) {
                    loadManualCapabilities()
                    if (lensInfoVisible) updateLensInfo()
                }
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
        if (manualEnabled) {
            setAutoExposure { success ->
                if (success) performCameraSwitch()
                else status.text = "تعذر إلغاء التحكم اليدوي؛ لم يتم تبديل الكاميرا"
            }
            return
        }
        performCameraSwitch()
    }

    private fun performCameraSwitch() {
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
        torch.isEnabled = enabled && !manualEnabled && info?.hasFlashUnit() == true
        exposure.isEnabled = enabled && !manualEnabled && state?.isExposureCompensationSupported == true
        manualButton.isEnabled = enabled && manualSupported && !manualApplying
        manualButton.text = when { !manualSupported -> "التحكم اليدوي غير مدعوم"; manualEnabled -> "العودة إلى التعريض التلقائي"; else -> "تفعيل التحكم اليدوي" }
        lensInfoButton.isEnabled = enabled
        iso.isEnabled = enabled && manualEnabled && !manualApplying
        shutterSpeed.isEnabled = enabled && manualEnabled && !manualApplying
        if (state?.isExposureCompensationSupported == true) {
            exposure.max = state.exposureCompensationRange.upper - state.exposureCompensationRange.lower
            exposure.progress = state.exposureCompensationIndex - state.exposureCompensationRange.lower
            updateExposureLabel(exposure.progress)
        } else {
            exposureLabel.text = "EV · غير متاح"
        }
    }


    private fun loadManualCapabilities() {
        try {
            val info = controller.cameraInfo ?: return
            val camera2 = Camera2CameraInfo.from(info)
            val capabilities = camera2.getCameraCharacteristic(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES)
            val isoSupported = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE)
            val shutterSupported = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE)
            val supportsManual = capabilities?.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR) == true
            manualSupported = supportsManual && isoSupported != null && shutterSupported != null &&
                isoSupported.lower > 0 && isoSupported.upper >= isoSupported.lower &&
                shutterSupported.lower > 0L && shutterSupported.upper >= shutterSupported.lower
            isoRange = if (manualSupported) isoSupported else null
            shutterRange = if (manualSupported) shutterSupported else null
            if (manualSupported) {
                val isoBounds = isoRange!!
                val shutterBounds = shutterRange!!
                selectedIso = 200.coerceIn(isoBounds.lower, isoBounds.upper)
                selectedShutterNs = 16_666_667L.coerceIn(shutterBounds.lower, shutterBounds.upper)
                iso.progress = ManualExposureMath.progressForIso(selectedIso, 100, isoBounds.lower, isoBounds.upper)
                shutterSpeed.progress = ManualExposureMath.progressForExposure(selectedShutterNs, 100, shutterBounds.lower, shutterBounds.upper)
                updateManualLabels()
            } else {
                isoLabel.text = "ISO · غير مدعوم"
                shutterLabel.text = "Shutter · غير مدعوم"
            }
        } catch (_: Exception) {
            manualSupported = false
            isoRange = null
            shutterRange = null
            isoLabel.text = "ISO · غير متاح"
            shutterLabel.text = "Shutter · غير متاح"
        }
        refreshControls()
    }

    private fun updateManualLabels() {
        val isoBounds = isoRange ?: return
        val shutterBounds = shutterRange ?: return
        selectedIso = ManualExposureMath.isoAt(iso.progress, 100, isoBounds.lower, isoBounds.upper)
        selectedShutterNs = ManualExposureMath.exposureAt(shutterSpeed.progress, 100, shutterBounds.lower, shutterBounds.upper)
        isoLabel.text = "ISO $selectedIso"
        shutterLabel.text = "Shutter ${ManualExposureMath.shutterLabel(selectedShutterNs)}"
    }

    private fun toggleManualExposure() {
        if (!controlsReady || saving || manualApplying || !manualSupported) return
        if (manualEnabled) {
            setAutoExposure { success ->
                status.text = if (success) "عاد التعريض التلقائي" else "تعذر إعادة التعريض التلقائي"
            }
        } else {
            updateManualLabels()
            applyManualExposure(selectedIso, selectedShutterNs) { success ->
                status.text = if (success) "التحكم اليدوي نشط · ISO $selectedIso · ${ManualExposureMath.shutterLabel(selectedShutterNs)}"
                    else "هذا الجهاز لم يقبل إعدادات ISO أو الغالق اليدوية"
                refreshControls()
            }
        }
    }

    private fun applyManualExposure(isoValue: Int, exposureNs: Long, done: (Boolean) -> Unit) {
        val control = controller.cameraControl
        if (!controlsReady || control == null) { done(false); return }
        val options = CaptureRequestOptions.Builder()
            .setCaptureRequestOption(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_OFF)
            .setCaptureRequestOption(CaptureRequest.SENSOR_SENSITIVITY, isoValue)
            .setCaptureRequestOption(CaptureRequest.SENSOR_EXPOSURE_TIME, exposureNs)
            .build()
        manualApplying = true
        refreshControls()
        try {
            val future = Camera2CameraControl.from(control).setCaptureRequestOptions(options)
            future.addListener({
                val success = runCatching { future.get(); true }.getOrDefault(false)
                if (isDestroyed) return@addListener
                manualApplying = false
                if (success) manualEnabled = true
                done(success)
                refreshControls()
            }, ContextCompat.getMainExecutor(this))
        } catch (_: Exception) {
            manualApplying = false
            done(false)
            refreshControls()
        }
    }

    private fun setAutoExposure(done: (Boolean) -> Unit) {
        val control = controller.cameraControl
        if (!controlsReady || control == null) { done(false); return }
        manualApplying = true
        refreshControls()
        try {
            val options = CaptureRequestOptions.Builder()
                .setCaptureRequestOption(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON)
                .build()
            val future = Camera2CameraControl.from(control).setCaptureRequestOptions(options)
            future.addListener({
                val success = runCatching { future.get(); true }.getOrDefault(false)
                if (isDestroyed) return@addListener
                manualApplying = false
                if (success) manualEnabled = false
                done(success)
                refreshControls()
            }, ContextCompat.getMainExecutor(this))
        } catch (_: Exception) {
            manualApplying = false
            done(false)
            refreshControls()
        }
    }

    private fun configureManualSliders() {
        iso.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser) updateManualLabels()
            }
            override fun onStartTrackingTouch(bar: SeekBar) {}
            override fun onStopTrackingTouch(bar: SeekBar) {
                if (manualEnabled && controlsReady && !saving) {
                    updateManualLabels()
                    applyManualExposure(selectedIso, selectedShutterNs) { ok ->
                        if (!ok) status.text = "تعذر تطبيق ISO على هذا الحساس"
                    }
                }
            }
        })
        shutterSpeed.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser) updateManualLabels()
            }
            override fun onStartTrackingTouch(bar: SeekBar) {}
            override fun onStopTrackingTouch(bar: SeekBar) {
                if (manualEnabled && controlsReady && !saving) {
                    updateManualLabels()
                    applyManualExposure(selectedIso, selectedShutterNs) { ok ->
                        if (!ok) status.text = "تعذر تطبيق سرعة الغالق على هذا الحساس"
                    }
                }
            }
        })
    }


    private fun toggleLensInfo() {
        if (!controlsReady) return
        lensInfoVisible = !lensInfoVisible
        lensInfoText.visibility = if (lensInfoVisible) ViewGroup.VISIBLE else ViewGroup.GONE
        lensInfoButton.text = if (lensInfoVisible) "إخفاء معلومات الحساس" else "معلومات الحساس والعدسة"
        if (lensInfoVisible) updateLensInfo()
    }

    private fun updateLensInfo() {
        try {
            val info = controller.cameraInfo ?: return
            val camera2 = Camera2CameraInfo.from(info)
            val facing = camera2.getCameraCharacteristic(CameraCharacteristics.LENS_FACING)
            val focal = camera2.getCameraCharacteristic(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)
            val sensorSize = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)
            val pixels = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_PIXEL_ARRAY_SIZE)
            val minimumFocus = camera2.getCameraCharacteristic(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE)
            val flash = camera2.getCameraCharacteristic(CameraCharacteristics.FLASH_INFO_AVAILABLE)
            val hardware = camera2.getCameraCharacteristic(CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL)
            val isoBounds = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE)
            val shutterBounds = camera2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE)
            val capabilities = camera2.getCameraCharacteristic(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES)
            val manual = capabilities?.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR) == true
            val physicalIds: Set<String>? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                camera2.getCameraCharacteristic(CameraCharacteristics.LOGICAL_MULTI_CAMERA_PHYSICAL_IDS) else null
            val facingLabel = when (facing) {
                CameraCharacteristics.LENS_FACING_BACK -> "خلفية"
                CameraCharacteristics.LENS_FACING_FRONT -> "أمامية"
                CameraCharacteristics.LENS_FACING_EXTERNAL -> "خارجية"
                else -> "غير معروف"
            }
            val hardwareLabel = when (hardware) {
                CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL_LEGACY -> "Legacy"
                CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL_LIMITED -> "Limited"
                CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL_FULL -> "Full"
                CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL_3 -> "Level 3"
                CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL_EXTERNAL -> "External"
                else -> "غير معلن"
            }
            lensInfoText.text = buildString {
                appendLine("معرّف الكاميرا: ${camera2.cameraId} · ${facingLabel}")
                appendLine("مستوى العتاد: $hardwareLabel")
                appendLine("البعد البؤري: ${focal?.joinToString { String.format(Locale.US, "%.1fmm", it) } ?: "غير معلن"}")
                appendLine("حجم الحساس: ${sensorSize?.let { String.format(Locale.US, "%.2f × %.2fmm", it.width, it.height) } ?: "غير معلن"}")
                appendLine("دقة الحساس: ${pixels?.let { "${it.width} × ${it.height}" } ?: "غير معلنة"}")
                appendLine("أقرب مسافة تركيز: ${minimumFocus?.let { String.format(Locale.US, "%.2f diopter", it) } ?: "غير معلنة"}")
                appendLine("فلاش: ${if (flash == true) "متاح" else "غير متاح"} · Manual Sensor: ${if (manual && isoBounds != null && shutterBounds != null) "مدعوم" else "غير مدعوم"}")
                appendLine("ISO: ${isoBounds?.let { "${it.lower}–${it.upper}" } ?: "غير معلن"}")
                appendLine("الغالق: ${shutterBounds?.let { "${ManualExposureMath.shutterLabel(it.lower)}–${ManualExposureMath.shutterLabel(it.upper)}" } ?: "غير معلن"}")
                append("معرّفات العدسات الفعلية المرتبطة: ${physicalIds?.takeIf { it.isNotEmpty() }?.joinToString() ?: "غير معلنة"}")
            }
        } catch (_: Exception) {
            lensInfoText.text = "تعذر قراءة معلومات الحساس من هذا الجهاز"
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
