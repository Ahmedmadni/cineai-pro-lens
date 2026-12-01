package com.cineai.camerapro

import android.Manifest
import android.net.Uri
import androidx.activity.OnBackPressedCallback
import java.util.concurrent.Executors
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.widget.ScrollView
import androidx.appcompat.app.AlertDialog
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
@androidx.annotation.OptIn(markerClass = [ExperimentalCamera2Interop::class])
class NativePhotoActivity : AppCompatActivity() {
    private var lut: NativeLut? = null
    private val lutWorker = Executors.newSingleThreadExecutor()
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
    private var selectedCameraId: String? = null
    private lateinit var cameraPicker: Button
    private lateinit var focusButton: Button
    private lateinit var whiteBalanceButton: Button
    private var maxFocusDiopters = 0f
    private var supportedWhiteBalance = emptyList<Int>()
    private var capabilitiesCameraId: String? = null
    private var resetAfterBackground = false
    private var controlFault = false
    private data class SensorOverrides(val iso: Int? = null, val shutterNs: Long? = null, val focus: Float? = null, val wb: Int? = null)
    private var overrides = SensorOverrides()
    private data class CameraChoice(val id: String, val front: Boolean, val label: String)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bytes = intent.getByteArrayExtra("lutBytes")
        if (bytes != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            lut = runCatching { NativeLut(intent.getIntExtra("lutSize", 0), bytes, intent.getFloatExtra("lutIntensity", -1f), intent.getStringExtra("lutBlend") ?: "") }.getOrNull()
        }
        front = if (savedInstanceState?.containsKey("front") == true) savedInstanceState.getBoolean("front") else intent.getBooleanExtra("front", false)
        selectedCameraId = savedInstanceState?.getString("cameraId")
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
        if (lut != null) root.addView(TextView(this).apply {
            text = "LUT: " + (intent.getStringExtra("lutName") ?: "LUT") + " · نسخة معالجة بعد الالتقاط فقط"
            setTextColor(Color.LTGRAY); gravity = Gravity.CENTER; textSize = 12f
        })
        preview = PreviewView(this).apply {
            scaleType = PreviewView.ScaleType.FIT_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
        val controls = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
        val close = Button(this).apply { text = "رجوع"; setOnClickListener { requestClose() } }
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
        cameraPicker = Button(this).apply { text = "اختيار الكاميرا"; isEnabled = false; setOnClickListener { showCameraPicker() } }
        focusButton = Button(this).apply { text = "التركيز: تلقائي"; isEnabled = false; setOnClickListener { chooseFocus() } }
        whiteBalanceButton = Button(this).apply { text = "WB: تلقائي"; isEnabled = false; setOnClickListener { chooseWhiteBalance() } }
        adjustment.addView(focusButton)
        adjustment.addView(whiteBalanceButton)
        adjustment.addView(cameraPicker)
        adjustment.addView(lensInfoButton)
        adjustment.addView(lensInfoText)
        controls.addView(torch, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        NativeCameraChrome.attach(root, preview, adjustment, controls, false)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { requestClose() }
        })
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
        outState.putString("cameraId", selectedCameraId)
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

    private fun selectorFor(id: String): CameraSelector = CameraSelector.Builder()
        .addCameraFilter { infos -> infos.filter { info ->
            runCatching { Camera2CameraInfo.from(info).cameraId == id }.getOrDefault(false)
        } }
        .build()

    private fun selector() = selectedCameraId?.let(::selectorFor)
        ?: if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA

    private fun cameraChoices(): List<CameraChoice> {
        val manager = getSystemService(CameraManager::class.java)
        return manager.cameraIdList.mapNotNull { id ->
            runCatching {
                if (!controller.hasCamera(selectorFor(id))) return@runCatching null
                val c = manager.getCameraCharacteristics(id)
                val facing = c.get(CameraCharacteristics.LENS_FACING)
                val label = when (facing) {
                    CameraCharacteristics.LENS_FACING_FRONT -> "أمامية"
                    CameraCharacteristics.LENS_FACING_BACK -> "خلفية"
                    else -> "أخرى"
                }
                val focal = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)
                    ?.joinToString(" / ") { String.format(Locale.US, "%.1f mm", it) } ?: ""
                CameraChoice(id, facing == CameraCharacteristics.LENS_FACING_FRONT, "$label · ID $id · $focal")
            }.getOrNull()
        }
    }

    private fun showCameraPicker() {
        if (!controlsReady || saving || manualApplying) return
        val choices = runCatching { cameraChoices() }.getOrDefault(emptyList())
        if (choices.isEmpty()) { status.text = "لا توجد كاميرات مستقلة متاحة"; return }
        val current = controller.cameraInfo?.let { runCatching { Camera2CameraInfo.from(it).cameraId }.getOrNull() }
        AlertDialog.Builder(this)
            .setTitle("الكاميرات المتاحة للمحرك")
            .setSingleChoiceItems(choices.map { it.label }.toTypedArray(), choices.indexOfFirst { it.id == current }) { dialog, index ->
                dialog.dismiss()
                val choice = choices[index]
                if (choice.id != current) requestCameraSwitch(choice.front, choice.id)
            }
            .setNegativeButton("إلغاء", null)
            .show()
    }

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
                if (selectedCameraId != null && !controller.hasCamera(selector())) selectedCameraId = null
                if (!hasFront && !hasBack && selectedCameraId == null) {
                    val first = cameraChoices().firstOrNull()
                    selectedCameraId = first?.id
                    if (first != null) front = first.front
                }
                if (!hasFront && !hasBack && selectedCameraId == null) {
                    status.text = "لا توجد كاميرا مدعومة"
                    return@addListener
                }
                if (selectedCameraId == null) {
                    if (front && !hasFront) front = false
                    if (!front && !hasBack) front = true
                }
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
                val activeId = controller.cameraInfo?.let { runCatching { Camera2CameraInfo.from(it).cameraId }.getOrNull() }
                val facingMatches = controller.cameraInfo?.let { info ->
                    runCatching { Camera2CameraInfo.from(info).getCameraCharacteristic(CameraCharacteristics.LENS_FACING) }.getOrNull()
                } == if (front) CameraCharacteristics.LENS_FACING_FRONT else CameraCharacteristics.LENS_FACING_BACK
                controlsReady = streaming && if (selectedCameraId != null) activeId == selectedCameraId else facingMatches
                refreshControls()
                if (controlsReady && !saving && !controlFault) {
                    loadManualCapabilities()
                    if (lensInfoVisible) updateLensInfo()
                    if (resetAfterBackground) attemptBackgroundReset()
                    else if (!manualApplying) status.text = "CameraX · اضغط للتركيز أو قرّب بإصبعين"
                }
            }
        } catch (e: Exception) {
            status.text = "تعذر تشغيل الكاميرا الأصلية. يمكنك الرجوع للمحرك السابق."
            bound = false
            controlsReady = false
            refreshControls()
            controller.unbind()
        }
    }

    private fun attemptBackgroundReset() {
        if (!resetAfterBackground || !controlsReady || saving || manualApplying || controlFault) return
        resetAfterBackground = false
        applyOverrides(SensorOverrides()) { ok ->
            status.text = if (ok) "استؤنف التصوير بالإعدادات التلقائية" else "تعذر إعادة إعدادات الكاميرا؛ أعد فتح التصوير"
        }
    }

    private fun switchCamera() {
        if (!hasFront || !hasBack) return
        requestCameraSwitch(!front, null)
    }

    private fun requestCameraSwitch(nextFront: Boolean, nextId: String?) {
        if (!bound || saving || !controlsReady || manualApplying || controlFault || resetAfterBackground) return
        if (overrides != SensorOverrides()) {
            applyOverrides(SensorOverrides()) { success ->
                if (success) performCameraSwitch(nextFront, nextId)
                else status.text = "تعذر إلغاء التحكم اليدوي؛ لم يتم تبديل الكاميرا"
            }
        } else performCameraSwitch(nextFront, nextId)
    }

    private fun performCameraSwitch(nextFront: Boolean, nextId: String?) {
        if (!bound || saving || !controlsReady || manualApplying || controlFault || resetAfterBackground) return
        val oldFront = front
        val oldId = selectedCameraId
        capabilitiesCameraId = null
        val generation = ++controlGeneration
        controlsReady = false
        refreshControls()
        shutter.isEnabled = false
        flip.isEnabled = false
        status.text = "جارٍ تبديل الكاميرا…"
        try {
            front = nextFront
            selectedCameraId = nextId
            val target = selector()
            check(controller.hasCamera(target))
            controller.cameraSelector = target
            // Do not enable controls until a preview from the selected camera arrives.
            preview.postDelayed({
                if (generation == controlGeneration && !controlsReady && !isDestroyed && !isFinishing) {
                    front = oldFront
                    selectedCameraId = oldId
                    runCatching { controller.cameraSelector = selector() }
                    status.text = "تعذر بدء معاينة الكاميرا المختارة؛ تمت محاولة الرجوع"
                }
            }, 5000L)
        } catch (_: Exception) {
            front = oldFront
            selectedCameraId = oldId
            runCatching { controller.cameraSelector = selector() }
            status.text = "الكاميرا المختارة غير متاحة؛ تمت محاولة الرجوع"
        }
    }

    private fun takePhoto() {
        if (!bound || !controlsReady || saving || manualApplying || controlFault || resetAfterBackground || preview.previewStreamState.value != PreviewView.StreamState.STREAMING) return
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
                    val uri = result.savedUri
                    val grade = lut
                    if (uri != null && grade != null && !isDestroyed && !isFinishing) saveLutCopy(uri, grade)
                    else finishSave(if (uri != null) "تم الحفظ في معرض الهاتف" else "لم يُؤكد حفظ الصورة")
                }
                override fun onError(exception: ImageCaptureException) {
                    finishSave("تعذر التقاط الصورة أو حفظها")
                }
            })
        } catch (e: Exception) { finishSave("تعذر التقاط الصورة") }
    }

    private fun requestClose() {
        if (saving) { status.text = "جارٍ إنهاء الحفظ؛ الأصل لا يتغير عند المعالجة"; return }
        finish()
    }

    private fun saveLutCopy(original: Uri, grade: NativeLut) {
        status.text = "تم حفظ الأصل؛ جارٍ إنشاء نسخة LUT…"
        val app = applicationContext
        try {
            lutWorker.execute {
                val saved = runCatching { NativeLutExport.save(app, original, grade) }.isSuccess
                runOnUiThread {
                    finishSave(if (saved) "تم حفظ الأصل ونسخة LUT" else "الأصل محفوظ؛ تعذر إنشاء نسخة LUT")
                }
            }
        } catch (_: Exception) { finishSave("الأصل محفوظ؛ تعذر بدء معالجة LUT") }
    }

    private fun finishSave(message: String) {
        if (isFinishing || isDestroyed) return
        saving = false
        status.text = message
        refreshControls()
        attemptBackgroundReset()
    }

    private fun configureControls() {
        controller.zoomState.observe(this) { state ->
            if (state != null) {
                if (!zoom.isPressed) zoom.progress = (state.linearZoom * 100).toInt()
                zoomLabel.text = String.format(Locale.US, "Zoom %.1fx", state.zoomRatio)
                zoom.isEnabled = controlsReady && !saving && !manualApplying && !controlFault && !resetAfterBackground && state.maxZoomRatio > state.minZoomRatio
            }
        }
        controller.torchState.observe(this) { state ->
            torch.text = if (state == TorchState.ON) "إطفاء المصباح" else "تشغيل المصباح"
        }
        zoom.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser && controlsReady && !saving && !manualApplying && !controlFault && !resetAfterBackground) {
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
                if (!controlsReady || saving || manualApplying || manualEnabled || controlFault || resetAfterBackground) return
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
        val enabled = controlsReady && !saving && !manualApplying && !controlFault && !resetAfterBackground && info != null
        cameraPicker.isEnabled = enabled
        shutter.isEnabled = enabled
        flip.isEnabled = enabled && hasFront && hasBack
        zoom.isEnabled = enabled && controller.zoomState.value?.let { it.maxZoomRatio > it.minZoomRatio } == true
        torch.isEnabled = enabled && !manualEnabled && info?.hasFlashUnit() == true
        exposure.isEnabled = enabled && !manualEnabled && state?.isExposureCompensationSupported == true
        manualButton.isEnabled = enabled && manualSupported && !manualApplying
        manualButton.text = when { !manualSupported -> "التحكم اليدوي غير مدعوم"; manualEnabled -> "العودة إلى التعريض التلقائي"; else -> "تفعيل التحكم اليدوي" }
        lensInfoButton.isEnabled = enabled
        focusButton.isEnabled = enabled && maxFocusDiopters > 0f
        focusButton.text = overrides.focus?.let { "التركيز: " + focusLabel(it) } ?: "التركيز: تلقائي"
        whiteBalanceButton.isEnabled = enabled && supportedWhiteBalance.isNotEmpty()
        whiteBalanceButton.text = "WB: " + wbLabel(overrides.wb)
        controller.isTapToFocusEnabled = enabled && overrides.focus == null
        controller.isPinchToZoomEnabled = enabled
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
            if (capabilitiesCameraId == camera2.cameraId) return
            capabilitiesCameraId = camera2.cameraId
            val afModes = camera2.getCameraCharacteristic(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES)
            val focus = camera2.getCameraCharacteristic(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE) ?: 0f
            maxFocusDiopters = if (focus.isFinite() && focus > 0f && afModes?.contains(CaptureRequest.CONTROL_AF_MODE_OFF) == true) focus else 0f
            val wbModes = camera2.getCameraCharacteristic(CameraCharacteristics.CONTROL_AWB_AVAILABLE_MODES)
            supportedWhiteBalance = listOf(CaptureRequest.CONTROL_AWB_MODE_INCANDESCENT, CaptureRequest.CONTROL_AWB_MODE_FLUORESCENT, CaptureRequest.CONTROL_AWB_MODE_DAYLIGHT, CaptureRequest.CONTROL_AWB_MODE_CLOUDY_DAYLIGHT, CaptureRequest.CONTROL_AWB_MODE_SHADE, CaptureRequest.CONTROL_AWB_MODE_TWILIGHT, CaptureRequest.CONTROL_AWB_MODE_WARM_FLUORESCENT).filter { wbModes?.contains(it) == true }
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
            capabilitiesCameraId = null
            maxFocusDiopters = 0f
            supportedWhiteBalance = emptyList()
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
        if (!controlsReady || saving || manualApplying || !manualSupported || controlFault || resetAfterBackground) return
        if (manualEnabled) {
            setAutoExposure { success ->
                status.text = if (success) "عاد التعريض التلقائي" else "تعذر إعادة التعريض التلقائي"
            }
        } else {
            updateManualLabels()
            applyManualExposure(selectedIso, selectedShutterNs) { success ->
                status.text = if (success) "تم قبول طلب التحكم اليدوي · ISO $selectedIso · ${ManualExposureMath.shutterLabel(selectedShutterNs)}"
                    else "هذا الجهاز لم يقبل إعدادات ISO أو الغالق اليدوية"
                refreshControls()
            }
        }
    }

    private fun applyManualExposure(isoValue: Int, exposureNs: Long, done: (Boolean) -> Unit) =
        applyOverrides(overrides.copy(iso = isoValue, shutterNs = exposureNs), done)

    private fun setAutoExposure(done: (Boolean) -> Unit) =
        applyOverrides(overrides.copy(iso = null, shutterNs = null), done)

    // Submit a complete snapshot: changing AF or WB must not erase AE overrides.
    private fun applyOverrides(next: SensorOverrides, done: (Boolean) -> Unit) {
        val control = controller.cameraControl
        if (!controlsReady || control == null || manualApplying || saving || controlFault || resetAfterBackground) { done(false); return }
        if (!ManualControlPolicy.accepts(next.iso, next.shutterNs, next.focus, next.wb,
                isoRange?.let { it.lower..it.upper }, shutterRange?.let { it.lower..it.upper }, maxFocusDiopters, supportedWhiteBalance)) {
            done(false); return
        }
        val owner = controlGeneration
        val builder = CaptureRequestOptions.Builder()
        if (next.iso != null && next.shutterNs != null) {
            builder.setCaptureRequestOption(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_OFF)
            builder.setCaptureRequestOption(CaptureRequest.SENSOR_SENSITIVITY, next.iso)
            builder.setCaptureRequestOption(CaptureRequest.SENSOR_EXPOSURE_TIME, next.shutterNs)
        }
        next.focus?.let {
            builder.setCaptureRequestOption(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_OFF)
            builder.setCaptureRequestOption(CaptureRequest.LENS_FOCUS_DISTANCE, it)
        }
        next.wb?.let { builder.setCaptureRequestOption(CaptureRequest.CONTROL_AWB_MODE, it) }
        manualApplying = true
        refreshControls()
        var completed = false
        fun complete(success: Boolean) {
            if (completed || owner != controlGeneration || isDestroyed || isFinishing) return
            completed = true
            manualApplying = false
            if (success) {
                overrides = next
                manualEnabled = next.iso != null && next.shutterNs != null
                refreshControls()
                done(true)
            } else {
                // A failed future does not prove the previous sensor request survived.
                controlFault = true
                refreshControls()
                done(false)
                status.text = "حالة التحكم بالحساس غير مؤكدة؛ أعد فتح الكاميرا"
            }
        }
        preview.postDelayed({ complete(false) }, 5000L)
        try {
            val interop = Camera2CameraControl.from(control)
            val future = if (next == SensorOverrides()) interop.clearCaptureRequestOptions()
                else interop.setCaptureRequestOptions(builder.build())
            future.addListener({ complete(runCatching { future.get(); true }.getOrDefault(false)) }, ContextCompat.getMainExecutor(this))
        } catch (_: Exception) { complete(false) }
    }

    private fun focusLabel(diopters: Float): String =
        if (diopters == 0f) "∞" else String.format(Locale.US, "%.2f D", diopters)

    private fun chooseFocus() {
        if (!controlsReady || saving || manualApplying || maxFocusDiopters <= 0f || controlFault || resetAfterBackground) return
        val generation = controlGeneration
        val distances: List<Float?> = listOf(null, 0f) + (1..10).map { maxFocusDiopters * it / 10f }
        val labels = distances.map { it?.let(::focusLabel) ?: "تلقائي (AF)" }
        AlertDialog.Builder(this).setTitle("التركيز اليدوي · قوة العدسة (Diopter)")
            .setSingleChoiceItems(labels.toTypedArray(), distances.indexOf(overrides.focus)) { dialog, index ->
                dialog.dismiss()
                if (!controlsReady || saving || manualApplying || generation != controlGeneration || controlFault || resetAfterBackground) return@setSingleChoiceItems
                applyOverrides(overrides.copy(focus = distances[index])) { ok ->
                    status.text = if (ok) "تم إرسال إعداد التركيز" else "تعذر تطبيق التركيز"
                }
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun wbLabel(mode: Int?): String = when (mode) {
        CaptureRequest.CONTROL_AWB_MODE_INCANDESCENT -> "متوهج"
        CaptureRequest.CONTROL_AWB_MODE_FLUORESCENT -> "فلورسنت"
        CaptureRequest.CONTROL_AWB_MODE_WARM_FLUORESCENT -> "فلورسنت دافئ"
        CaptureRequest.CONTROL_AWB_MODE_DAYLIGHT -> "ضوء النهار"
        CaptureRequest.CONTROL_AWB_MODE_CLOUDY_DAYLIGHT -> "غائم"
        CaptureRequest.CONTROL_AWB_MODE_SHADE -> "ظل"
        CaptureRequest.CONTROL_AWB_MODE_TWILIGHT -> "شفق"
        else -> "تلقائي"
    }

    private fun chooseWhiteBalance() {
        if (!controlsReady || saving || manualApplying || supportedWhiteBalance.isEmpty() || controlFault || resetAfterBackground) return
        val generation = controlGeneration
        val modes: List<Int?> = listOf(null) + supportedWhiteBalance
        AlertDialog.Builder(this).setTitle("توازن اللون الأبيض · أوضاع الحساس")
            .setSingleChoiceItems(modes.map(::wbLabel).toTypedArray(), modes.indexOf(overrides.wb)) { dialog, index ->
                dialog.dismiss()
                if (!controlsReady || saving || manualApplying || generation != controlGeneration || controlFault || resetAfterBackground) return@setSingleChoiceItems
                applyOverrides(overrides.copy(wb = modes[index])) { ok ->
                    status.text = if (ok) "تم إرسال إعداد توازن الأبيض" else "تعذر تطبيق توازن الأبيض"
                }
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun configureManualSliders() {
        iso.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser) updateManualLabels()
            }
            override fun onStartTrackingTouch(bar: SeekBar) {}
            override fun onStopTrackingTouch(bar: SeekBar) {
                if (manualEnabled && controlsReady && !saving && !manualApplying) {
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
                if (manualEnabled && controlsReady && !saving && !manualApplying) {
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
                getSystemService(CameraManager::class.java).getCameraCharacteristics(camera2.cameraId).physicalCameraIds else null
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
        if (!controlsReady || saving || manualApplying || manualEnabled || controlFault || resetAfterBackground || controller.cameraInfo?.hasFlashUnit() != true) return
        val generation = controlGeneration
        torch.isEnabled = false
        val future = controller.enableTorch(controller.torchState.value != TorchState.ON)
        future.addListener({
            if (generation != controlGeneration || isDestroyed) return@addListener
            runCatching { future.get() }.onFailure { status.text = "تعذر تشغيل المصباح" }
            refreshControls()
        }, ContextCompat.getMainExecutor(this))
    }

    override fun onStop() {
        controlGeneration++
        controlsReady = false
        resetAfterBackground = overrides != SensorOverrides() || manualApplying || resetAfterBackground
        manualApplying = false
        if (::controller.isInitialized) refreshControls()
        super.onStop()
    }

    override fun onDestroy() {
        lutWorker.shutdown()
        controlGeneration++
        controlsReady = false
        if (::controller.isInitialized) {
            preview.controller = null
            controller.unbind()
        }
        super.onDestroy()
    }
}
