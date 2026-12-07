package com.cineai.camerapro

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.media.MediaMetadataRetriever
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.util.Range
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.view.Gravity
import android.view.Surface
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AlertDialog
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.core.DynamicRange
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.MediaStoreOutputOptions
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.util.Locale

/** Opt-in native video. Recorder writes directly to MediaStore without a JS blob. */
class NativeVideoActivity : AppCompatActivity() {
    private lateinit var preview: PreviewView
    private lateinit var status: TextView
    private lateinit var recordButton: Button
    private lateinit var pauseButton: Button
    private lateinit var micButton: Button
    private lateinit var flipButton: Button
    private lateinit var qualityButton: Button
    private lateinit var fpsButton: Button
    private lateinit var rangeButton: Button
    private var requestedRange = DynamicRange.SDR
    private var supportedRanges: List<DynamicRange> = listOf(DynamicRange.SDR)
    private lateinit var stabilizationButton: Button
    private lateinit var savedDetails: TextView
    private var requestedFps: Range<Int>? = null
    private var fpsChoices: List<Range<Int>> = emptyList()
    private var stabilizationSupported = false
    private var stabilizationRequested = false
    private var requestedQuality: Quality? = null
    private var supportedQualities: List<Quality> = emptyList()
    private var pausePending = false
    private var binding = false
    private var lastPreviewState = false
    private var provider: ProcessCameraProvider? = null
    private var video: VideoCapture<Recorder>? = null
    private var previewUseCase: Preview? = null
    private var recording: Recording? = null
    private var front = false
    private var audio = false
    private var streaming = false
    private var starting = false
    private var stopping = false
    private var paused = false
    private var closeAfterSave = false
    private var generation = 0
    private lateinit var thermalLabel: TextView
    private var thermalStatus: Int? = null
    private var thermalStopped = false
    private val thermalHandler = Handler(Looper.getMainLooper())
    private val thermalPoll = object : Runnable {
        override fun run() {
            refreshThermal()
            thermalHandler.postDelayed(this, 5_000)
        }
    }

    private fun refreshThermal() {
        thermalStatus = ThermalPolicy.read(this)
        thermalLabel.text = when {
            thermalStatus == null -> "الحالة الحرارية: غير متاحة"
            ThermalPolicy.shouldStop(thermalStatus) -> "ضغط حراري حرج — انتظر انخفاض الحرارة"
            thermalStatus == 3 -> "ضغط حراري مرتفع — خفّض الجودة قبل التسجيل التالي"
            else -> "الحالة الحرارية: " + if (thermalStatus == 0) "طبيعية" else "ضغط خفيف أو متوسط"
        }
        if (ThermalPolicy.shouldStop(thermalStatus) && recording != null && !stopping) {
            thermalStopped = true
            stopVideo()
        }
        refreshButtons()
    }

    override fun onStart() {
        super.onStart()
        thermalHandler.removeCallbacks(thermalPoll)
        thermalHandler.post(thermalPoll)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        front = savedInstanceState?.getBoolean("front") ?: intent.getBooleanExtra("front", false)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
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
            setTextColor(Color.WHITE); gravity = Gravity.CENTER
            text = "CameraX · فيديو أصلي"; setPadding(8, 12, 8, 12)
        }
        preview = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FIT_CENTER
        }
        savedDetails = TextView(this).apply { setTextColor(Color.LTGRAY); textSize = 12f; gravity = Gravity.CENTER }
        thermalLabel = TextView(this).apply { setTextColor(Color.LTGRAY); textSize = 12f; gravity = Gravity.CENTER }
        root.addView(status)
        root.addView(thermalLabel)
        root.addView(savedDetails)
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        val settings = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        val videoOptions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        val close = Button(this).apply { text = "رجوع"; setOnClickListener { requestClose() } }
        recordButton = Button(this).apply { text = "تسجيل"; setOnClickListener { if (recording != null) stopVideo() else startVideo() } }
        pauseButton = Button(this).apply { text = "إيقاف مؤقت"; setOnClickListener { togglePause() } }
        micButton = Button(this).apply { text = "الصوت: مغلق"; setOnClickListener { toggleAudio() } }
        flipButton = Button(this).apply { text = "تبديل الكاميرا"; setOnClickListener { flipCamera() } }
        qualityButton = Button(this).apply { text = "الجودة: تلقائي"; setOnClickListener { chooseQuality() } }
        for (button in listOf(close, recordButton, pauseButton)) actions.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        for (button in listOf(micButton, flipButton, qualityButton)) settings.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        fpsButton = Button(this).apply { text = "FPS: Auto"; setOnClickListener { chooseFps() } }
        stabilizationButton = Button(this).apply { text = "التثبيت: مغلق"; setOnClickListener { toggleStabilization() } }
        rangeButton = Button(this).apply { text = "SDR"; setOnClickListener { chooseDynamicRange() } }
        for (button in listOf(fpsButton, stabilizationButton, rangeButton)) videoOptions.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val tools = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; addView(settings); addView(videoOptions) }
        NativeCameraChrome.attach(root, preview, tools, actions, true)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { requestClose() }
        })
        preview.previewStreamState.observe(this) { state ->
            lastPreviewState = state == PreviewView.StreamState.STREAMING
            streaming = lastPreviewState && video != null && !binding
            refreshButtons()
        }
        refreshButtons()
        ensurePermissions()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBoolean("front", front)
        super.onSaveInstanceState(outState)
    }

    private fun granted(permission: String) = ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun ensurePermissions() {
        val needed = mutableListOf(Manifest.permission.CAMERA)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        val missing = needed.filterNot(::granted)
        if (missing.isEmpty()) initialize() else requestPermissions(missing.toTypedArray(), 200)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 200) {
            if (grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) initialize()
            else status.text = "لم تُمنح أذونات الكاميرا أو الحفظ"
        } else if (requestCode == 201) {
            audio = granted(Manifest.permission.RECORD_AUDIO)
            status.text = if (audio) "الصوت مفعّل" else "لم يُمنح إذن الميكروفون؛ التسجيل الصامت متاح"
            refreshButtons()
        }
    }

    private fun initialize() {
        status.text = "جارٍ تهيئة الفيديو الأصلي…"
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            if (isDestroyed || isFinishing) return@addListener
            try {
                provider = future.get()
                val p = provider!!
                val preferred = selector()
                if (!p.hasCamera(preferred)) front = !front
                bindCamera()
            } catch (_: Exception) {
                status.text = "تعذر تهيئة الفيديو الأصلي"
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun selector() = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA

    private fun bindCamera(): Boolean {
        val p = provider ?: return false
        binding = true
        streaming = false
        lastPreviewState = false
        video = null
        refreshButtons()
        return try {
            p.unbindAll()
            val rotation = preview.display?.rotation ?: Surface.ROTATION_0
            val view = Preview.Builder().setTargetRotation(rotation).build()
            view.setSurfaceProvider(preview.surfaceProvider)
            val info = selector().filter(p.availableCameraInfos).firstOrNull() ?: error("NO_CAMERA")
            val capabilities = Recorder.getVideoCapabilities(info)
            // Only advertise explicit HDR encodings supported by this Recorder/camera.
            val candidates = listOf(DynamicRange.SDR, DynamicRange.HLG_10_BIT, DynamicRange.HDR10_10_BIT)
            supportedRanges = candidates.filter { range ->
                range in capabilities.supportedDynamicRanges && capabilities.getSupportedQualities(range).isNotEmpty()
            }
            if (requestedRange !in supportedRanges) requestedRange = DynamicRange.SDR
            supportedQualities = capabilities.getSupportedQualities(requestedRange)
            stabilizationSupported = capabilities.isStabilizationSupported
            fpsChoices = info.supportedFrameRateRanges.filter { it.lower > 0 && it.upper <= 60 }.sortedWith(compareBy<Range<Int>> { it.upper }.thenBy { it.lower })
            if (requestedFps !in fpsChoices) requestedFps = null
            if (requestedQuality !in supportedQualities) requestedQuality = null
            val builder = Recorder.Builder()
            requestedQuality?.let { builder.setQualitySelector(QualitySelector.from(it)) }
            val recorder = builder.build()
            if (!canRequestStabilization()) stabilizationRequested = false
            val captureBuilder = VideoCapture.Builder(recorder).setTargetRotation(rotation)
                .setDynamicRange(requestedRange)
            requestedFps?.let { captureBuilder.setTargetFrameRate(it) }
            captureBuilder.setVideoStabilizationEnabled(stabilizationRequested)
            val capture = captureBuilder.build()
            p.bindToLifecycle(this, selector(), view, capture)
            previewUseCase = view
            video = capture
            binding = false
            streaming = lastPreviewState
            status.text = "جاهز للتسجيل عند بدء المعاينة"
            refreshButtons()
            true
        } catch (_: Exception) {
            previewUseCase = null
            binding = false
            streaming = false
            status.text = "تعذر تشغيل الكاميرا للفيديو"
            refreshButtons()
            false
        }
    }

    private data class VideoOptions(val quality: Quality?, val fps: Range<Int>?, val stabilization: Boolean, val range: DynamicRange)
    private fun options() = VideoOptions(requestedQuality, requestedFps, stabilizationRequested, requestedRange)
    private fun restoreOptions(value: VideoOptions) {
        requestedQuality = value.quality
        requestedFps = value.fps
        stabilizationRequested = value.stabilization
        requestedRange = value.range
    }

    // Keep EIS within the documented conservative <=1080p / <=30 FPS envelope.
    private fun canRequestStabilization(): Boolean =
        stabilizationSupported && requestedRange == DynamicRange.SDR && requestedQuality in listOf(Quality.SD, Quality.HD, Quality.FHD) &&
            requestedFps?.upper?.let { it <= 30 } == true

    private fun idleSettings() = recording == null && !starting && !stopping && !binding && streaming
    private fun fpsLabel(range: Range<Int>?): String = when {
        range == null -> "Auto"
        range.lower == range.upper -> range.upper.toString()
        else -> "${range.lower}–${range.upper}"
    }

    private fun applyOptions(old: VideoOptions) {
        if (bindCamera()) return
        restoreOptions(old)
        status.text = if (bindCamera()) "تعذر تطبيق الإعداد؛ تمت استعادة الإعداد السابق"
            else "تعذر تشغيل الكاميرا؛ ارجع وأعد فتحها"
    }

    private fun rangeLabel(range: DynamicRange): String = when (range) {
        DynamicRange.HLG_10_BIT -> "HLG · 10-bit"
        DynamicRange.HDR10_10_BIT -> "HDR10 · 10-bit"
        else -> "SDR"
    }

    private fun chooseDynamicRange() {
        if (!idleSettings() || supportedRanges.size < 2) return
        val choices = supportedRanges.toList()
        AlertDialog.Builder(this)
            .setTitle("النطاق الديناميكي المستهدف")
            .setSingleChoiceItems(choices.map(::rangeLabel).toTypedArray(), choices.indexOf(requestedRange)) { dialog, index ->
                dialog.dismiss()
                if (!idleSettings() || choices[index] == requestedRange) return@setSingleChoiceItems
                val old = options()
                requestedRange = choices[index]
                // Recalculate valid quality choices on the new range and avoid combining unverified HDR/EIS.
                requestedQuality = null
                requestedFps = null
                stabilizationRequested = false
                applyOptions(old)
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun chooseFps() {
        if (!idleSettings()) return
        val choices: List<Range<Int>?> = listOf(null) + fpsChoices
        AlertDialog.Builder(this)
            .setTitle("معدل الإطارات المستهدف (قد يتغير حسب الدقة)")
            .setSingleChoiceItems(choices.map(::fpsLabel).toTypedArray(), choices.indexOf(requestedFps)) { dialog, index ->
                dialog.dismiss()
                if (!idleSettings() || choices[index] == requestedFps) return@setSingleChoiceItems
                val old = options()
                requestedFps = choices[index]
                applyOptions(old)
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun toggleStabilization() {
        if (!idleSettings() || !canRequestStabilization()) return
        val old = options()
        stabilizationRequested = !stabilizationRequested
        applyOptions(old)
    }

    private fun qualityLabel(quality: Quality?): String = when (quality) {
        Quality.UHD -> "UHD / 4K"
        Quality.FHD -> "FHD / 1080p"
        Quality.HD -> "HD / 720p"
        Quality.SD -> "SD"
        null -> "تلقائي"
        else -> quality.toString()
    }

    private fun chooseQuality() {
        if (recording != null || starting || stopping || binding || !streaming) return
        val choices: List<Quality?> = listOf(null) + supportedQualities
        val labels = choices.map(::qualityLabel).toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("جودة الفيديو المدعومة")
            .setSingleChoiceItems(labels, choices.indexOf(requestedQuality)) { dialog, index ->
                dialog.dismiss()
                if (recording != null || starting || stopping || binding) return@setSingleChoiceItems
                val old = options()
                val next = choices[index]
                if (old.quality == next) return@setSingleChoiceItems
                requestedQuality = next
                applyOptions(old)
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun flipCamera() {
        if (recording != null || starting || stopping) return
        val p = provider ?: return
        val previous = front
        val oldOptions = options()
        front = !front
        if (!runCatching { p.hasCamera(selector()) }.getOrDefault(false) || !bindCamera()) {
            front = previous
            restoreOptions(oldOptions)
            bindCamera()
            status.text = "الكاميرا الأخرى غير متاحة"
        }
    }

    private fun toggleAudio() {
        if (recording != null || starting || stopping) return
        if (audio) { audio = false; refreshButtons(); return }
        if (granted(Manifest.permission.RECORD_AUDIO)) {
            audio = true
            refreshButtons()
        } else requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 201)
    }

    @SuppressLint("MissingPermission")
    private fun startVideo() {
        if (starting || stopping || recording != null || !streaming || isFinishing) return
        refreshThermal()
        if (ThermalPolicy.shouldStop(thermalStatus)) {
            status.text = "التسجيل غير متاح أثناء الضغط الحراري الحرج"
            return
        }
        val capture = video ?: return
        if (audio && !granted(Manifest.permission.RECORD_AUDIO)) {
            audio = false
            status.text = "أُلغي إذن الصوت؛ أعد اختيار التسجيل"
            refreshButtons()
            return
        }
        thermalStopped = false
        starting = true
        val owner = ++generation
        savedDetails.text = ""
        paused = false
        pausePending = false
        refreshButtons()
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, "cineai-video-${System.currentTimeMillis()}.mp4")
            put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/CineAI Camera Pro")
        }
        try {
            capture.targetRotation = preview.display?.rotation ?: Surface.ROTATION_0
            val output = MediaStoreOutputOptions.Builder(contentResolver, MediaStore.Video.Media.EXTERNAL_CONTENT_URI)
                .setContentValues(values).build()
            var pending = capture.output.prepareRecording(this, output)
            if (audio) pending = pending.withAudioEnabled()
            status.text = "جارٍ بدء التسجيل…"
            recording = pending.start(ContextCompat.getMainExecutor(this)) { event -> onVideoEvent(owner, event) }
        } catch (_: Exception) {
            starting = false
            recording = null
            status.text = "تعذر بدء التسجيل"
            refreshButtons()
        }
    }

    private fun onVideoEvent(owner: Int, event: VideoRecordEvent) {
        if (owner != generation) return
        if (event is VideoRecordEvent.Finalize) {
            val uri = event.outputResults.outputUri
            val usable = !event.hasError() && uri != android.net.Uri.EMPTY && event.recordingStats.numBytesRecorded > 0
            // Do not advertise failed or empty output as saved. Preserve nonempty failed clips for manual recovery.
            if (!usable && uri != android.net.Uri.EMPTY && event.recordingStats.numBytesRecorded == 0L)
                runCatching { contentResolver.delete(uri, null, null) }
            recording = null
            starting = false
            stopping = false
            paused = false
            pausePending = false
            if (isDestroyed || isFinishing) return
            status.text = if (usable) { if (thermalStopped) "تم حفظ الفيديو بعد الإيقاف الوقائي الحراري" else "تم حفظ الفيديو في معرض الهاتف" }
                else "لم يكتمل التسجيل (رمز ${event.error})؛ قد يوجد ملف غير مكتمل في المعرض"
            refreshButtons()
            if (usable && !closeAfterSave) inspectSavedVideo(uri, owner)
            if (closeAfterSave) finish()
            return
        }
        if (isDestroyed || isFinishing) return
        when (event) {
            is VideoRecordEvent.Start -> { starting = false; status.text = "جارٍ التسجيل" }
            is VideoRecordEvent.Pause -> { paused = true; pausePending = false }
            is VideoRecordEvent.Resume -> { paused = false; pausePending = false }
            is VideoRecordEvent.Status -> {
                if (!stopping) {
                    val seconds = event.recordingStats.recordedDurationNanos / 1_000_000_000L
                    status.text = String.format(Locale.US, "%s · %02d:%02d · %.1f MB", if (paused) "متوقف مؤقتًا" else "REC", seconds / 60, seconds % 60, event.recordingStats.numBytesRecorded / 1_000_000.0)
                }
            }
            else -> Unit
        }
        refreshButtons()
    }

    // Read encoded metadata off the main thread. Missing metadata is not guessed.
    private fun inspectSavedVideo(uri: Uri, owner: Int) {
        savedDetails.text = "جارٍ قراءة خصائص الملف المحفوظ…"
        Thread {
            val retriever = MediaMetadataRetriever()
            val summary = try {
                retriever.setDataSource(applicationContext, uri)
                fun number(key: Int) = retriever.extractMetadata(key)?.toLongOrNull()
                val width = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
                val height = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
                val rotation = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)
                val duration = number(MediaMetadataRetriever.METADATA_KEY_DURATION)
                val frames = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
                    number(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT) else null
                val audioPresent = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)
                val parts = mutableListOf<String>()
                if (width != null && height != null && width > 0 && height > 0) {
                    val swap = rotation == 90L || rotation == 270L
                    parts.add(if (swap) "$height × $width" else "$width × $height")
                }
                if (frames != null && frames > 0 && duration != null && duration > 0)
                    parts.add(String.format(Locale.US, "%.1f FPS متوسط تقريبي", frames * 1000.0 / duration))
                if (duration != null && duration > 0)
                    parts.add(String.format(Locale.US, "%.1f ثانية", duration / 1000.0))
                if (audioPresent == "yes") parts.add("مسار صوتي موجود")
                inspectColorTransfer(uri)?.let { parts.add(it) }
                if (parts.isEmpty()) "تعذر قراءة خصائص الملف" else parts.joinToString(" · ")
            } catch (_: Exception) {
                "تم الحفظ؛ تعذر قراءة خصائص الملف"
            } finally {
                runCatching { retriever.release() }
            }
            runOnUiThread {
                if (!isDestroyed && !isFinishing && generation == owner) savedDetails.text = summary
            }
        }.start()
    }

    // Container color-transfer metadata identifies HLG/PQ, not measured scene dynamic range.
    private fun inspectColorTransfer(uri: Uri): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return null
        val extractor = MediaExtractor()
        return try {
            extractor.setDataSource(applicationContext, uri, null)
            for (index in 0 until extractor.trackCount) {
                val format = extractor.getTrackFormat(index)
                if (format.getString(MediaFormat.KEY_MIME)?.startsWith("video/") != true) continue
                if (!format.containsKey(MediaFormat.KEY_COLOR_TRANSFER)) return null
                return when (format.getInteger(MediaFormat.KEY_COLOR_TRANSFER)) {
                    MediaFormat.COLOR_TRANSFER_HLG -> "HLG (بيانات الملف)"
                    MediaFormat.COLOR_TRANSFER_ST2084 -> "PQ (بيانات الملف)"
                    MediaFormat.COLOR_TRANSFER_SDR_VIDEO -> "SDR (بيانات الملف)"
                    else -> null
                }
            }
            null
        } catch (_: Exception) { null }
        finally { runCatching { extractor.release() } }
    }

    private fun togglePause() {
        val active = recording ?: return
        if (starting || stopping || pausePending) return
        pausePending = true
        refreshButtons()
        try { if (paused) active.resume() else active.pause() }
        catch (_: Exception) { pausePending = false; status.text = "تعذر تغيير حالة التسجيل"; refreshButtons() }
    }

    private fun stopVideo() {
        val active = recording ?: return
        if (stopping) return
        stopping = true
        status.text = if (thermalStopped) "ضغط حراري حرج؛ جارٍ إنهاء الملف بأمان…" else "جارٍ إنهاء الملف…"
        refreshButtons()
        try { active.stop() } catch (_: Exception) {
            runCatching { active.close() }
            status.text = "تعذر إنهاء التسجيل؛ لا تغلق التطبيق حتى يحاول المحرك إنهاء الملف"
        }
    }

    private fun requestClose() {
        if (recording != null) {
            closeAfterSave = true
            stopVideo()
        } else if (!starting) finish()
    }

    private fun refreshButtons() {
        val active = recording != null
        recordButton.text = if (active) "إنهاء" else "تسجيل"
        recordButton.isEnabled = !stopping && (active || (!starting && streaming && video != null && !ThermalPolicy.shouldStop(thermalStatus)))
        pauseButton.text = if (paused) "استئناف" else "إيقاف مؤقت"
        pauseButton.isEnabled = active && !starting && !stopping && !pausePending
        micButton.text = if (audio) "الصوت: مفعّل" else "الصوت: مغلق"
        micButton.isEnabled = !active && !starting && !stopping
        flipButton.isEnabled = !active && !starting && !stopping && streaming && video != null
        qualityButton.text = "الجودة: " + qualityLabel(requestedQuality)
        qualityButton.isEnabled = idleSettings() && supportedQualities.isNotEmpty()
        fpsButton.text = "FPS: " + fpsLabel(requestedFps)
        fpsButton.isEnabled = idleSettings() && fpsChoices.isNotEmpty()
        rangeButton.text = rangeLabel(requestedRange)
        rangeButton.isEnabled = idleSettings() && supportedRanges.size > 1
        stabilizationButton.text = when {
            !canRequestStabilization() -> "التثبيت: غير متاح لهذا الإعداد"
            stabilizationRequested -> "التثبيت: مطلوب"
            else -> "التثبيت: مغلق"
        }
        stabilizationButton.isEnabled = idleSettings() && canRequestStabilization()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val rotation = preview.display?.rotation ?: Surface.ROTATION_0
        previewUseCase?.targetRotation = rotation
        // Keep the file orientation fixed once recording starts.
        if (recording == null) video?.targetRotation = rotation
    }

    override fun onStop() {
        thermalHandler.removeCallbacks(thermalPoll)
        stopVideo()
        super.onStop()
    }

    override fun onDestroy() {
        thermalHandler.removeCallbacks(thermalPoll)
        recording?.let { runCatching { it.close() } }
        provider?.unbindAll()
        super.onDestroy()
    }
}
