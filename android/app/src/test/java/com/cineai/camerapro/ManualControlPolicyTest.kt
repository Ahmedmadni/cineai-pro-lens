package com.cineai.camerapro

import org.junit.Assert.*
import org.junit.Test

class ManualControlPolicyTest {
    private fun accepts(iso: Int? = null, shutter: Long? = null, focus: Float? = null, wb: Int? = null,
                        isoRange: IntRange? = 50..3200, shutterRange: LongRange? = 1000L..500000000L,
                        maxFocus: Float = 10f) =
        ManualControlPolicy.accepts(iso, shutter, focus, wb, isoRange, shutterRange, maxFocus, listOf(2,5))

    @Test fun defaultsAndSupportedEndpoints() {
        assertTrue(accepts())
        assertTrue(accepts(50,1000,0f,2))
        assertTrue(accepts(3200,500000000,10f,5))
    }
    @Test fun rejectsPartialAndUnsupportedExposure() {
        assertFalse(accepts(iso=200))
        assertFalse(accepts(shutter=1000))
        assertFalse(accepts(49,1000))
        assertFalse(accepts(200,500000001))
        assertFalse(accepts(200,1000,isoRange=null))
    }
    @Test fun rejectsInvalidFocusAndWhiteBalance() {
        assertFalse(accepts(focus=Float.NaN))
        assertFalse(accepts(focus=11f))
        assertFalse(accepts(focus=0f,maxFocus=0f))
        assertFalse(accepts(focus=0f,maxFocus=Float.POSITIVE_INFINITY))
        assertFalse(accepts(wb=7))
    }
}
