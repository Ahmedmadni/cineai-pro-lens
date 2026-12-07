package com.cineai.camerapro

import android.content.Context
import android.hardware.camera2.CameraCharacteristics as C
import android.hardware.camera2.CameraManager
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Read-only hardware inventory. Does not open a competing camera session. */
@CapacitorPlugin(name = "CameraHardware")
class CameraHardwarePlugin : Plugin() {
    @PluginMethod
    fun thermalStatus(call: PluginCall) {
        val result = JSObject()
        result.put("status", ThermalPolicy.read(context) ?: org.json.JSONObject.NULL)
        call.resolve(result)
    }

    @PluginMethod
    fun listCameras(call: PluginCall) {
        try {
            val manager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameras = JSArray()
            for (id in manager.cameraIdList) {
                val c = manager.getCameraCharacteristics(id)
                val capabilities = c.get(C.REQUEST_AVAILABLE_CAPABILITIES) ?: intArrayOf()
                val entry = JSObject()
                entry.put("id", id)
                entry.put("facing", when (c.get(C.LENS_FACING)) {
                    C.LENS_FACING_FRONT -> "front"
                    C.LENS_FACING_BACK -> "back"
                    C.LENS_FACING_EXTERNAL -> "external"
                    else -> "unknown"
                })
                entry.put("manualSensor", capabilities.contains(C.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR))
                entry.put("raw", capabilities.contains(C.REQUEST_AVAILABLE_CAPABILITIES_RAW))
                entry.put("flash", c.get(C.FLASH_INFO_AVAILABLE) == true)
                val iso = c.get(C.SENSOR_INFO_SENSITIVITY_RANGE)
                if (iso != null) entry.put("iso", JSObject().put("min", iso.lower).put("max", iso.upper))
                val shutter = c.get(C.SENSOR_INFO_EXPOSURE_TIME_RANGE)
                if (shutter != null) entry.put("exposureNs", JSObject().put("min", shutter.lower).put("max", shutter.upper))
                val focal = JSArray()
                c.get(C.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.forEach { focal.put(it.toDouble()) }
                entry.put("focalLengthsMm", focal)
                val physical = JSArray()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) c.physicalCameraIds.forEach { physical.put(it) }
                entry.put("physicalIds", physical)
                cameras.put(entry)
            }
            call.resolve(JSObject().put("cameras", cameras))
        } catch (e: Exception) {
            call.reject("CAMERA_INVENTORY_FAILED", e)
        }
    }
}
