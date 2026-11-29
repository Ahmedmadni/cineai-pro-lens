package com.cineai.camerapro

import android.Manifest
import android.content.ContentValues
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.hardware.camera2.CameraCharacteristics
import android.media.MediaScannerConnection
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
@OptIn(ExperimentalCamera2Interop::class)
class NativeRawActivity : AppCompatActivity() {
    private lateinit var preview: PreviewView
    private lateinit var status: TextView
    private lateinit var shutter: Button
    private lateinit var picker: Button
    private lateinit var retry: Button
    private var provider: ProcessCameraProvider? = null
    private var viewUseCase: Preview? = null
    private var capture: ImageCapture? = null
    private var cameras: List<CameraInfo> = emptyList()
    private var activeId: String? = null
    private var streaming = false
    private var busy = false
    private var pendingFile: File? = null
    private val worker = Executors.newSingleThreadExecutor()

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
        root.addView(preview, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val row = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
        val close = Button(this).apply { text = "رجوع"; setOnClickListener { requestClose() } }
        shutter = Button(this).apply { text = "التقاط DNG"; setOnClickListener { takeRaw() } }
        picker = Button(this).apply { text = "اختيار الحساس"; setOnClickListener { chooseCamera() } }
        retry = Button(this).apply { text = "إعادة تصدير DNG"; setOnClickListener { pendingFile?.let(::exportRaw) } }
        for (button in listOf(close, shutter, picker)) row.addView(button, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(retry)
        root.addView(row)
        setContentView(root)
        ViewCompat.requestApplyInsets(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { requestClose() }
        })
        preview.previewStreamState.observe(this) {
            streaming = it == PreviewView.StreamState.STREAMING
            refresh()
        }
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
        else status.text = "لم تُمنح أذونات التصوير أو الحفظ"
    }

    private fun id(info: CameraInfo) = Camera2CameraInfo.from(info).cameraId

    private fun initialize() {
        status.text = "جارٍ اكتشاف الحساسات المدعومة…"
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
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
                    status.text = "لا توجد كاميرا تتيح RAW/DNG لهذا التطبيق"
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
            val raw = ImageCapture.Builder()
                .setOutputFormat(ImageCapture.OUTPUT_FORMAT_RAW)
                .setTargetRotation(rotation)
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).build()
            p.bindToLifecycle(this, selector, view, raw)
            viewUseCase = view
            capture = raw
            activeId = cameraId
            status.text = "RAW · DNG · ID $cameraId"
            refresh()
            true
        } catch (_: Exception) {
            status.text = "تعذر فتح الحساس بصيغة RAW"
            refresh()
            false
        }
    }

    private fun chooseCamera() {
        if (busy || pendingFile != null || cameras.size < 2) return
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
                if (next != previous && !bind(next) && previous != null) bind(previous)
            }.setNegativeButton("إلغاء", null).show()
    }

    private fun takeRaw() {
        if (busy || !streaming || pendingFile != null) return
        val raw = capture ?: return
        val folder = File(filesDir, "raw-pending")
        if (!folder.isDirectory && !folder.mkdirs()) { status.text = "تعذر إنشاء مجلد الحفظ المؤقت"; return }
        val file = File(folder, "cineai-${UUID.randomUUID()}.dng")
        busy = true
        status.text = "جارٍ التقاط البيانات الخام…"
        refresh()
        try {
            raw.targetRotation = preview.display?.rotation ?: Surface.ROTATION_0
            raw.takePicture(ImageCapture.OutputFileOptions.Builder(file).build(), ContextCompat.getMainExecutor(this),
                object : ImageCapture.OnImageSavedCallback {
                    override fun onImageSaved(result: ImageCapture.OutputFileResults) {
                        if (!file.isFile || file.length() <= 0) {
                            file.delete()
                            busy = false
                            if (!isDestroyed) { status.text = "لم يُنتج ملف DNG صالح للحفظ"; refresh() }
                            return
                        }
                        pendingFile = file
                        if (!isDestroyed && !isFinishing) exportRaw(file)
                    }
                    override fun onError(exception: ImageCaptureException) {
                        file.delete()
                        busy = false
                        if (!isDestroyed) { status.text = "تعذر التقاط RAW"; refresh() }
                    }
                })
        } catch (_: Exception) { file.delete(); busy = false; status.text = "تعذر بدء الالتقاط"; refresh() }
    }

    private fun exportRaw(file: File) {
        busy = true
        status.text = "جارٍ تصدير DNG إلى الصور…"
        refresh()
        worker.execute {
            val saved = runCatching { publishDng(file) }.isSuccess
            if (saved) file.delete()
            runOnUiThread {
                if (isDestroyed || isFinishing) return@runOnUiThread
                busy = false
                pendingFile = if (saved) null else file
                status.text = if (saved) "تم حفظ DNG في Pictures/CineAI Camera Pro"
                    else "فشل التصدير؛ الملف الخام محفوظ داخليًا. أعد المحاولة."
                refresh()
            }
        }
    }

    private fun publishDng(file: File) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, file.name)
                put(MediaStore.Images.Media.MIME_TYPE, "image/x-adobe-dng")
                put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CineAI Camera Pro")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                ?: error("MEDIA_INSERT_FAILED")
            try {
                val output = contentResolver.openOutputStream(uri, "w") ?: error("MEDIA_OPEN_FAILED")
                output.use { out -> file.inputStream().use { input -> check(input.copyTo(out) == file.length()) } }
                check(contentResolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null) == 1)
            } catch (e: Exception) { runCatching { contentResolver.delete(uri, null, null) }; throw e }
        } else {
            @Suppress("DEPRECATION")
            val folder = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "CineAI Camera Pro")
            check(folder.isDirectory || folder.mkdirs())
            val destination = File(folder, file.name)
            check(!destination.exists())
            try {
                file.copyTo(destination)
                check(destination.length() == file.length())
            } catch (e: Exception) { destination.delete(); throw e }
            MediaScannerConnection.scanFile(this, arrayOf(destination.absolutePath), arrayOf("image/x-adobe-dng"), null)
        }
    }

    private fun requestClose() {
        if (busy) { status.text = "انتظر اكتمال حفظ الملف"; return }
        if (pendingFile != null) {
            AlertDialog.Builder(this).setMessage("ملف DNG لم يُصدّر بعد. سيبقى في التخزين الداخلي للتطبيق.")
                .setPositiveButton("خروج") { _, _ -> finish() }.setNegativeButton("إعادة المحاولة") { _, _ -> pendingFile?.let(::exportRaw) }.show()
        } else finish()
    }

    private fun refresh() {
        shutter.isEnabled = !busy && streaming && capture != null && pendingFile == null
        picker.isEnabled = !busy && cameras.size > 1 && pendingFile == null
        retry.visibility = if (pendingFile != null) android.view.View.VISIBLE else android.view.View.GONE
        retry.isEnabled = !busy && pendingFile != null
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
