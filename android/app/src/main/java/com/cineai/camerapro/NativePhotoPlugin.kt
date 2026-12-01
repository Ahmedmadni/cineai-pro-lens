package com.cineai.camerapro

import android.content.Intent
import android.os.Build
import android.util.Base64
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "NativePhoto")
class NativePhotoPlugin : Plugin() {
    @PluginMethod
    fun open(call: PluginCall) {
        val target = when {
            call.getBoolean("raw", false) == true -> NativeRawActivity::class.java
            call.getBoolean("video", false) == true -> NativeVideoActivity::class.java
            else -> NativePhotoActivity::class.java
        }
        val intent = Intent(context, target)
        intent.putExtra("front", call.getBoolean("front", false) == true)
        val lut = call.getObject("lut")
        if (lut != null) {
            if (target != NativePhotoActivity::class.java || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                call.reject("معالجة LUT الأصلية للصور متاحة على Android 10 فأحدث"); return
            }
            try {
                val size = lut.optInt("size", 0)
                val rgb = lut.optString("rgb", "")
                require(size in 2..33 && rgb.length <= 144_000)
                val bytes = Base64.decode(rgb, Base64.DEFAULT)
                val intensity = lut.optDouble("intensity", -1.0).toFloat()
                val blend = lut.optString("blend", "")
                NativeLut(size, bytes, intensity, blend)
                intent.putExtra("lutSize", size)
                intent.putExtra("lutBytes", bytes)
                intent.putExtra("lutIntensity", intensity)
                intent.putExtra("lutBlend", blend)
                intent.putExtra("lutName", lut.optString("name", "LUT").take(80))
            } catch (_: Exception) { call.reject("بيانات LUT غير صالحة"); return }
        }
        startActivityForResult(call, intent, "onPhotoClosed")
    }

    @ActivityCallback
    private fun onPhotoClosed(call: PluginCall?, result: ActivityResult) {
        call?.resolve(JSObject().put("closed", true))
    }
}
