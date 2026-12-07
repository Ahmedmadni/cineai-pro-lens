package com.cineai.camerapro

import android.content.Context
import android.os.Build
import android.os.PowerManager

/** Android thermal pressure, not CPU or battery temperature in degrees. */
internal object ThermalPolicy {
    fun read(context: Context): Int? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
        return runCatching {
            val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
            power.currentThermalStatus.takeIf { it in 0..6 }
        }.getOrNull()
    }

    // Severe (3) warns, critical (4), emergency (5), shutdown (6) stop.
    fun shouldStop(status: Int?): Boolean = status != null && status in 4..6
}
