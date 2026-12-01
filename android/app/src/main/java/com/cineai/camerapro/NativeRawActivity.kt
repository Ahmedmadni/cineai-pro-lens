package com.cineai.camerapro

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.ImageFormat
import android.hardware.camera2.CameraCharacteristics
import android.media.MediaScannerConnection
import android.net.Uri
import android.view.View
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.view.Gravity
import android.view.Surface
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AlertDialog
import androidx.camera.camera2.interop.Camera2CameraInfo
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
import androidx.camera.core.CameraInfo
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

/** Separate RAW-only path. No JPEG conversion or fabricated RAW output. */
@androidx.annotation.OptIn(markerClass = [ExperimentalCamera2Interop::class])
class NativeRawActivity : AppCompatActivity() {
    private lateinit var preview: PreviewView
    private lateinit var status: TextView
    private lateinit var shutter: Button
    private lateinit var picker: Button
    private lateinit var retry: Button
    private lateinit var formatButton: Button
    private var dualSupported = false
    private var dual = false
    private var captureGeneration = 0
    private var exportGeneration = 0
    private var provider: ProcessCameraProvider? = null
    private var viewUseCase: Preview? = null
    private var capture: ImageCapture? = null
    private var cameras: List<CameraInfo> = emptyList()
    private var activeId: String? = null
    private var streaming = false
    private var busy = false
    private var captureBlocked = false
    private var pendingFile: File? = null
    private val worker = Executors.newSingleThreadExecutor()
    private val pendingStore by lazy { RawPendingStore(File(filesDir, "raw-pending")) }
    private var pendingCount = 0
    private var initializing = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.BLACK) }
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        status = TextView(this).apply { text = "RAW · DNG"; setTextColor(Color.WHITE); gravity = Gravity.CENTER; setPadding(8, 12, 8, 12) }
        preview = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FIT_CENTER
        }
        root.addView(status)
        val row = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
        val close = Button(this).apply { text = "رجوع"; setOnClickListener { requestClose() } }
        shutter = Button(this).apply { text = "التقاط DNG"; setOnClickListener { takeRaw() } }
        picker = Button(this).apply { text = "اختيار الحساس"; setOnClickListener { chooseCamera() } }
        retry = Button(this).apply { text = "إعادة تصدير DNG"; setOnClickListener { pendingFile?.let(::exportRaw) } }
        for (button in listOf(close, shutter, picker)) row.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        formatButton = Button(this).apply { text = "DNG"; setOnClickListener { toggleFormat() } }
        val tools = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; addView(formatButton); addView(retry) }
        NativeCameraChrome.attach(root, preview, tools, row, true)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { requestClose() }
        })
        preview.previewStreamState.observe(this) {
            streaming = it == PreviewView.StreamState.STREAMING
            refresh()
        }
        recoverPending()
        refresh()
        val missing = mutableListOf(Manifest.permission.CAMERA)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) missing.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        val required = missing.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
        if (required.isEmpty()) initialize() else requestPermissions(required.toTypedArray(), 301)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != 301) return
        if (grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) initialize()
        else { status.text = "لم تُمنح أذونات التصوير أو الحفظ"; refresh() }
    }

    private fun id(info: CameraInfo) = Camera2CameraInfo.from(info).cameraId

    private fun initialize() {
        if (initializing || provider != null) return
        initializing = true
        if (pendingFile == null) status.text = "جارٍ اكتشاف الحساسات المدعومة…"
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            initializing = false
            if (isDestroyed || isFinishing) return@addListener
            try {
                val p = future.get()
                provider = p
                cameras = p.availableCameraInfos.filter { info ->
                    runCatching {
                        val caps = Camera2CameraInfo.from(info).getCameraCharacteristic(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES)
                        caps?.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_RAW) == true &&
                            ImageCapture.OUTPUT_FORMAT_RAW in ImageCapture.getImageCaptureCapabilities(info).supportedOutputFormats
                    }.getOrDefault(false)
                }
                if (cameras.isEmpty()) {
                    if (pendingFile == null) status.text = "لا توجد كاميرا تتيح RAW/DNG لهذا التطبيق"
                    refresh()
                    return@addListener
                }
                val front = intent.getBooleanExtra("front", false)
                val facing = if (front) CameraCharacteristics.LENS_FACING_FRONT else CameraCharacteristics.LENS_FACING_BACK
                val preferred = cameras.firstOrNull {
                    Camera2CameraInfo.from(it).getCameraCharacteristic(CameraCharacteristics.LENS_FACING) == facing
                } ?: cameras.first()
                bind(id(preferred))
            } catch (_: Exception) { status.text = "تعذرت تهيئة RAW"; refresh() }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun bind(cameraId: String): Boolean {
        val p = provider ?: return false
        capture = null
        streaming = false
        refresh()
        return try {
            p.unbindAll()
            val selector = CameraSelector.Builder().addCameraFilter { infos -> infos.filter { id(it) == cameraId } }.build()
            val rotation = preview.display?.rotation ?: Surface.ROTATION_0
            val view = Preview.Builder().setTargetRotation(rotation).build()
            view.setSurfaceProvider(preview.surfaceProvider)
            val info = cameras.first { id(it) == cameraId }
            dualSupported = ImageCapture.OUTPUT_FORMAT_RAW_JPEG in ImageCapture.getImageCaptureCapabilities(info).supportedOutputFormats
            if (!dualSupported) dual = false
            val raw = ImageCapture.Builder()
                .setOutputFormat(if (dual) ImageCapture.OUTPUT_FORMAT_RAW_JPEG else ImageCapture.OUTPUT_FORMAT_RAW)
                .setTargetRotation(rotation)
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).build()
            p.bindToLifecycle(this, selector, view, raw)
            viewUseCase = view
            capture = raw
            activeId = cameraId
            if (pendingFile == null) status.text = (if (dual) "RAW + JPEG" else "RAW · DNG") + " · ID $cameraId"
            refresh()
            true
        } catch (_: Exception) {
            status.text = "تعذر فتح الحساس بصيغة RAW"
            refresh()
            false
        }
    }

    private fun chooseCamera() {
        if (busy || captureBlocked || pendingFile != null || cameras.size < 2) return
        val choices = cameras.toList()
        val names = choices.map { info ->
            val facing = Camera2CameraInfo.from(info).getCameraCharacteristic(CameraCharacteristics.LENS_FACING)
            val direction = when (facing) {
                CameraCharacteristics.LENS_FACING_FRONT -> "أمامية"
                CameraCharacteristics.LENS_FACING_BACK -> "خلفية"
                else -> "أخرى"
            }
            "$direction · ID ${id(info)}"
        }
        AlertDialog.Builder(this).setTitle("حساسات RAW المدعومة")
            .setSingleChoiceItems(names.toTypedArray(), choices.indexOfFirst { id(it) == activeId }) { dialog, index ->
                dialog.dismiss()
                val previous = activeId
                val next = id(choices[index])
                if (busy || pendingFile != null) return@setSingleChoiceItems
                val oldDual = dual
                if (next != previous && !bind(next) && previous != null) { dual = oldDual; bind(previous) }
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun toggleFormat() {
        if (busy || captureBlocked || pendingFile != null || !dualSupported) return
        val cameraId = activeId ?: return
        val previous = dual
        dual = !dual
        if (!bind(cameraId)) {
            dual = previous
            bind(cameraId)
            status.text = "تعذر تشغيل الصيغة المختارة؛ تمت محاولة استعادة السابقة"
        }
    }

    private fun takeRaw() {
        if (busy || captureBlocked || !streaming || pendingFile != null) return
        val raw = capture ?: return
        val pair = runCatching { pendingStore.newPair(dual) }.getOrElse {
            status.text = "تعذر إنشاء مجلد الحفظ المؤقت"; return
        }
        val paths = mutableMapOf(ImageFormat.RAW_SENSOR to pair.raw)
        pair.jpeg?.let { paths[ImageFormat.JPEG] = it }
        val remaining = paths.keys.toMutableSet()
        val owner = ++captureGeneration
        var ended = false
        var failed = false
        busy = true
        status.text = if (pair.jpeg != null) "جارٍ التقاط RAW + JPEG…" else "جارٍ التقاط البيانات الخام…"
        refresh()
        fun finishCapture() {
            if (ended) return
            ended = true
            if (isDestroyed || isFinishing || owner != captureGeneration) return
            busy = false
            if (failed && remaining.isNotEmpty()) captureBlocked = true
            recoverPending()
            val complete = pendingFile
            if (complete != null) exportRaw(complete, failed)
            else { status.text = if (captureBlocked) "التقاط غير مؤكد؛ أعد فتح الكاميرا قبل المحاولة" else "لم يُؤكد اكتمال أي ملف"; refresh() }
        }
        val callback = object : ImageCapture.OnImageSavedCallback {
            override fun onImageSaved(result: ImageCapture.OutputFileResults) {
                val format = if (pair.jpeg == null) ImageFormat.RAW_SENSOR else result.imageFormat
                val file = paths[format] ?: return
                if (!remaining.remove(format)) return
                if (runCatching { pendingStore.markComplete(file) }.isFailure) failed = true
                if (remaining.isEmpty()) finishCapture()
                // Late successful callbacks still mark the completed file; never delete it on another format's failure.
                if (ended && !busy && !isDestroyed && !isFinishing) { recoverPending(); refresh() }
            }
            override fun onError(exception: ImageCaptureException) {
                failed = true
                // The error callback has no format identifier. Preserve unconfirmed staging files.
                finishCapture()
            }
        }
        try {
            raw.targetRotation = preview.display?.rotation ?: Surface.ROTATION_0
            val rawOutput = ImageCapture.OutputFileOptions.Builder(pair.raw).build()
            val executor = ContextCompat.getMainExecutor(this)
            val jpeg = pair.jpeg
            if (jpeg == null) raw.takePicture(rawOutput, executor, callback)
            else raw.takePicture(rawOutput, ImageCapture.OutputFileOptions.Builder(jpeg).build(), executor, callback)
            // An incomplete pair must not lock the UI forever; completed files remain recoverable.
            preview.postDelayed({ if (!ended) { failed = true; finishCapture() } }, 60_000L)
        } catch (_: Exception) { failed = true; finishCapture() }
    }

    private fun recoverPending() {
        val completed = runCatching { pendingStore.completed() }.getOrDefault(emptyList())
        pendingCount = completed.size
        pendingFile = completed.firstOrNull()
        if (pendingFile != null) status.text = "يوجد $pendingCount ملف مكتمل ينتظر التصدير"
    }

    private fun exportRaw(file: File) = exportRaw(file, false)

    private fun exportRaw(file: File, partialCapture: Boolean) {
        if (busy || isDestroyed || isFinishing || !pendingStore.isCompleted(file)) return
        busy = true
        val exportOwner = ++exportGeneration
        status.text = "جارٍ تصدير الملفات المكتملة…"
        refresh()
        worker.execute {
            val saved = runCatching {
                // Delete local originals only after exact published-byte verification.
                for (item in pendingStore.completed()) {
                    publishDng(item)
                    check(pendingStore.removeCompleted(item))
                }
            }.isSuccess
            runOnUiThread {
                if (isDestroyed || isFinishing || exportOwner != exportGeneration) return@runOnUiThread
                busy = false
                recoverPending()
                status.text = when {
                    !saved -> "فشل تصدير ملف؛ النسخة المكتملة محفوظة داخليًا. أعد المحاولة."
                    pendingCount > 0 -> "تم التصدير؛ بقي $pendingCount ملف مكتمل"
                    captureBlocked -> "تم حفظ الملفات المؤكدة؛ أعد فتح الكاميرا قبل التقاط جديد"
                    partialCapture -> "تم حفظ الملف المكتمل فقط؛ لم يُؤكد اكتمال جميع مخرجات الالتقاط"
                    else -> "تم حفظ الصور في Pictures/CineAI Camera Pro"
                }
                refresh()
            }
        }
    }

    private fun publishDng(file: File) {
        val exportName = pendingStore.exportName(file)
        val mime = if (file.extension == "jpg") "image/jpeg" else "image/x-adobe-dng"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, exportName)
                put(MediaStore.Images.Media.MIME_TYPE, mime)
                put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CineAI Camera Pro")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
            val collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            // Reuse our existing published copy after interruption between publication and local cleanup.
            val existing = findPublishedDng(file)
            if (existing != null) return
            val uri = contentResolver.insert(collection, values) ?: error("MEDIA_INSERT_FAILED")
            try {
                val output = contentResolver.openOutputStream(uri, "w") ?: error("MEDIA_OPEN_FAILED")
                output.use { out -> file.inputStream().use { input -> check(input.copyTo(out) == file.length()) } }
                check(contentResolver.openInputStream(uri)?.let { sameRawBytes(file, it) } == true)
                check(contentResolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null) == 1)
            } catch (e: Exception) { runCatching { contentResolver.delete(uri, null, null) }; throw e }
        } else {
            @Suppress("DEPRECATION")
            val folder = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "CineAI Camera Pro")
            check(folder.isDirectory || folder.mkdirs())
            val destination = File(folder, exportName)
            if (destination.exists() && destination.length() == file.length() && sameRawBytes(file, destination.inputStream())) {
                MediaScannerConnection.scanFile(this, arrayOf(destination.absolutePath), arrayOf(mime), null)
                return
            }
            check(!destination.exists())
            try {
                file.copyTo(destination)
                check(destination.length() == file.length() && sameRawBytes(file, destination.inputStream()))
            } catch (e: Exception) { destination.delete(); throw e }
            MediaScannerConnection.scanFile(this, arrayOf(destination.absolutePath), arrayOf(mime), null)
        }
    }

    private fun findPublishedDng(file: File): Uri? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
        val collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val columns = arrayOf(MediaStore.Images.Media._ID, MediaStore.Images.Media.SIZE)
        val selection = "${MediaStore.Images.Media.DISPLAY_NAME} = ? AND ${MediaStore.Images.Media.RELATIVE_PATH} = ? AND ${MediaStore.Images.Media.IS_PENDING} = 0 AND ${MediaStore.Images.Media.OWNER_PACKAGE_NAME} = ?"
        val args = arrayOf(pendingStore.exportName(file), Environment.DIRECTORY_PICTURES + "/CineAI Camera Pro/", packageName)
        return contentResolver.query(collection, columns, selection, args, null)?.use { cursor ->
            while (cursor.moveToNext()) {
                if (cursor.getLong(1) == file.length()) {
                    val candidate = android.content.ContentUris.withAppendedId(collection, cursor.getLong(0))
                    if (contentResolver.openInputStream(candidate)?.let { sameRawBytes(file, it) } == true) return@use candidate
                }
            }
            null
        }
    }

    private fun requestClose() {
        if (busy) { status.text = "انتظر اكتمال حفظ الملف"; return }
        if (pendingFile != null) {
            AlertDialog.Builder(this).setMessage("توجد ملفات لم تُصدّر بعد. ستبقى في التخزين الداخلي للتطبيق.")
                .setPositiveButton("خروج") { _, _ -> finish() }.setNegativeButton("إعادة المحاولة") { _, _ -> pendingFile?.let(::exportRaw) }.show()
        } else finish()
    }

    private fun refresh() {
        shutter.isEnabled = !busy && !captureBlocked && streaming && capture != null && pendingFile == null
        picker.isEnabled = !busy && !captureBlocked && cameras.size > 1 && pendingFile == null
        retry.visibility = if (pendingFile != null) android.view.View.VISIBLE else android.view.View.GONE
        retry.isEnabled = !busy && pendingFile != null &&
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ||
                ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED)
        retry.text = "تصدير الملفات المعلّقة ($pendingCount)"
        formatButton.text = if (dual) "RAW + JPEG" else if (dualSupported) "RAW فقط" else "RAW فقط · JPEG المزدوج غير مدعوم"
        formatButton.isEnabled = !busy && !captureBlocked && pendingFile == null && streaming && dualSupported && capture != null
        shutter.text = if (dual) "التقاط RAW + JPEG" else "التقاط DNG"
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val rotation = preview.display?.rotation ?: Surface.ROTATION_0
        viewUseCase?.targetRotation = rotation
        if (!busy) capture?.targetRotation = rotation
    }

    override fun onDestroy() {
        provider?.unbindAll()
        worker.shutdown()
        super.onDestroy()
    }
}
