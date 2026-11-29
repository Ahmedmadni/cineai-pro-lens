package com.cineai.camerapro

import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.roundToInt

/** Logarithmic slider mapping for manual sensor values; kept Android-free for JVM tests. */
internal object ManualExposureMath {
    fun isoAt(progress: Int, steps: Int, minimum: Int, maximum: Int): Int {
        require(steps > 0 && minimum > 0 && maximum >= minimum)
        if (progress <= 0) return minimum
        if (progress >= steps) return maximum
        val fraction = progress.toDouble() / steps
        val value = exp(ln(minimum.toDouble()) + fraction * ln(maximum.toDouble() / minimum))
        return value.roundToInt().coerceIn(minimum, maximum)
    }

    fun exposureAt(progress: Int, steps: Int, minimum: Long, maximum: Long): Long {
        require(steps > 0 && minimum > 0L && maximum >= minimum)
        if (progress <= 0) return minimum
        if (progress >= steps) return maximum
        val fraction = progress.toDouble() / steps
        val value = exp(ln(minimum.toDouble()) + fraction * ln(maximum.toDouble() / minimum))
        return value.toLong().coerceIn(minimum, maximum)
    }

    fun progressForIso(value: Int, steps: Int, minimum: Int, maximum: Int): Int {
        require(steps > 0 && minimum > 0 && maximum >= minimum)
        if (minimum == maximum) return 0
        val fraction = (ln(value.coerceIn(minimum, maximum).toDouble()) - ln(minimum.toDouble())) /
            ln(maximum.toDouble() / minimum)
        return (fraction * steps).roundToInt().coerceIn(0, steps)
    }

    fun progressForExposure(value: Long, steps: Int, minimum: Long, maximum: Long): Int {
        require(steps > 0 && minimum > 0L && maximum >= minimum)
        if (minimum == maximum) return 0
        val fraction = (ln(value.coerceIn(minimum, maximum).toDouble()) - ln(minimum.toDouble())) /
            ln(maximum.toDouble() / minimum)
        return (fraction * steps).roundToInt().coerceIn(0, steps)
    }

    fun shutterLabel(exposureNanos: Long): String {
        require(exposureNanos > 0L)
        val durationSeconds = exposureNanos / 1_000_000_000.0
        return if (durationSeconds >= 0.1) String.format(java.util.Locale.US, "%.2fs", durationSeconds)
        else String.format(java.util.Locale.US, "1/%.0fs", 1.0 / durationSeconds)
    }
}
