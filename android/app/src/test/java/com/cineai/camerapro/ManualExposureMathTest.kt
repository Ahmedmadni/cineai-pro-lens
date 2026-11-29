package com.cineai.camerapro

import android.util.Range
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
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

    @Test fun defaultManualValuesMapBackToTheirSliderPositions() {
        val isoRange = Range(50, 3200)
        val isoProgress = ManualExposureMath.progressForIso(200, 100, isoRange)
        assertEquals(200, ManualExposureMath.isoAt(isoProgress, 100, isoRange))
        val shutterRange = Range(100_000L, 500_000_000L)
        val shutterProgress = ManualExposureMath.progressForExposure(16_666_667L, 100, shutterRange)
        val restored = ManualExposureMath.exposureAt(shutterProgress, 100, shutterRange)
        assertTrue(restored in 15_000_000L..18_000_000L)
    }

    @Test fun shutterLabelUsesReadableFractions() {
        assertEquals("1/1000s", ManualExposureMath.shutterLabel(1_000_000L))
        assertEquals("0.50s", ManualExposureMath.shutterLabel(500_000_000L))
        assertEquals("2.00s", ManualExposureMath.shutterLabel(2_000_000_000L))
    }
}
