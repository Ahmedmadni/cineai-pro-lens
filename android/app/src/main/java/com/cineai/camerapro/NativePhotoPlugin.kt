package com.cineai.camerapro

import android.content.Intent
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
        startActivityForResult(call, intent, "onPhotoClosed")
    }

    @ActivityCallback
    private fun onPhotoClosed(call: PluginCall?, result: ActivityResult) {
        call?.resolve(JSObject().put("closed", true))
    }
}
