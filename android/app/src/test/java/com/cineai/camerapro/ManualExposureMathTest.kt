package com.cineai.camerapro

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ManualExposureMathTest {
    @Test fun isoSliderUsesDeviceBounds() {
        assertEquals(50, ManualExposureMath.isoAt(0, 100, 50, 3200))
        assertEquals(3200, ManualExposureMath.isoAt(100, 100, 50, 3200))
        assertEquals(50, ManualExposureMath.isoAt(-5, 100, 50, 3200))
    }

    @Test fun shutterSliderUsesDeviceBounds() {
        assertEquals(100_000L, ManualExposureMath.exposureAt(0, 100, 100_000L, 500_000_000L))
        assertEquals(500_000_000L, ManualExposureMath.exposureAt(100, 100, 100_000L, 500_000_000L))
        assertEquals(100_000L, ManualExposureMath.exposureAt(-1, 100, 100_000L, 500_000_000L))
    }

    @Test fun defaultManualValuesMapBackToTheirSliderPositions() {
        val isoProgress = ManualExposureMath.progressForIso(200, 100, 50, 3200)
        assertTrue(ManualExposureMath.isoAt(isoProgress, 100, 50, 3200) in 195..205)
        val shutterProgress = ManualExposureMath.progressForExposure(16_666_667L, 100, 100_000L, 500_000_000L)
        val restored = ManualExposureMath.exposureAt(shutterProgress, 100, 100_000L, 500_000_000L)
        assertTrue(restored in 15_000_000L..18_000_000L)
    }

    @Test fun shutterLabelUsesReadableFractionsAndSeconds() {
        assertEquals("1/1000s", ManualExposureMath.shutterLabel(1_000_000L))
        assertEquals("0.50s", ManualExposureMath.shutterLabel(500_000_000L))
        assertEquals("2.00s", ManualExposureMath.shutterLabel(2_000_000_000L))
    }
}
