package com.cineai.camerapro

import android.util.Range
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.roundToInt

/** Logarithmic slider mapping for manual sensor values. */
internal object ManualExposureMath {
    fun isoAt(progress: Int, steps: Int, range: Range<Int>): Int {
        require(steps > 0 && range.lower > 0 && range.upper >= range.lower)
        val fraction = progress.coerceIn(0, steps).toDouble() / steps
        val value = exp(ln(range.lower.toDouble()) + fraction * ln(range.upper.toDouble() / range.lower))
        return value.roundToInt().coerceIn(range.lower, range.upper)
    }

    fun exposureAt(progress: Int, steps: Int, range: Range<Long>): Long {
        require(steps > 0 && range.lower > 0L && range.upper >= range.lower)
        val fraction = progress.coerceIn(0, steps).toDouble() / steps
        val value = exp(ln(range.lower.toDouble()) + fraction * ln(range.upper.toDouble() / range.lower))
        return value.toLong().coerceIn(range.lower, range.upper)
    }

    fun progressForIso(value: Int, steps: Int, range: Range<Int>): Int {
        require(steps > 0 && range.lower > 0 && range.upper >= range.lower)
        if (range.lower == range.upper) return 0
        val fraction = (ln(value.coerceIn(range.lower, range.upper).toDouble()) - ln(range.lower.toDouble())) /
            ln(range.upper.toDouble() / range.lower)
        return (fraction * steps).roundToInt().coerceIn(0, steps)
    }

    fun progressForExposure(value: Long, steps: Int, range: Range<Long>): Int {
        require(steps > 0 && range.lower > 0L && range.upper >= range.lower)
        if (range.lower == range.upper) return 0
        val fraction = (ln(value.coerceIn(range.lower, range.upper).toDouble()) - ln(range.lower.toDouble())) /
            ln(range.upper.toDouble() / range.lower)
        return (fraction * steps).roundToInt().coerceIn(0, steps)
    }

    fun shutterLabel(exposureNanos: Long): String {
        require(exposureNanos > 0L)
        val durationSeconds = exposureNanos / 1_000_000_000.0
        return if (durationSeconds >= 0.1) String.format(java.util.Locale.US, "%.2fs", durationSeconds)
        else String.format(java.util.Locale.US, "1/%.0fs", 1.0 / durationSeconds)
    }
}
