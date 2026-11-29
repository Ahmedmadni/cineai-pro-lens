package com.cineai.camerapro

import android.util.Range
import org.junit.Assert.assertEquals
import org.junit.Test

class ManualExposureMathTest {
    @Test fun isoSliderUsesDeviceBounds() {
        val range = Range(50, 3200)
        assertEquals(50, ManualExposureMath.isoAt(0, 100, range))
        assertEquals(3200, ManualExposureMath.isoAt(100, 100, range))
        assertEquals(50, ManualExposureMath.isoAt(-5, 100, range))
    }

    @Test fun shutterSliderUsesDeviceBounds() {
        val range = Range(100_000L, 500_000_000L)
        assertEquals(100_000L, ManualExposureMath.exposureAt(0, 100, range))
        assertEquals(500_000_000L, ManualExposureMath.exposureAt(100, 100, range))
        assertEquals(100_000L, ManualExposureMath.exposureAt(-1, 100, range))
    }

    @Test fun shutterLabelUsesReadableFractions() {
        assertEquals("1/1000s", ManualExposureMath.shutterLabel(1_000_000L))
        assertEquals("0.50s", ManualExposureMath.shutterLabel(500_000_000L))
    }
}
