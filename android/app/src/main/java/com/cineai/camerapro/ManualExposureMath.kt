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

    fun shutterLabel(exposureNanos: Long): String {
        require(exposureNanos > 0L)
        val seconds = 1_000_000_000.0 / exposureNanos
        return if (seconds >= 1.0) String.format(java.util.Locale.US, "%.2fs", 1.0 / seconds)
        else String.format(java.util.Locale.US, "1/%.0fs", seconds)
    }
}
