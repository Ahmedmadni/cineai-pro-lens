package com.cineai.camerapro

import org.junit.Assert.*
import org.junit.Test

class NativeLutTest {
    private fun cube(invert: Boolean = false): ByteArray {
        val bytes = ByteArray(24)
        var i = 0
        for (b in 0..1) for (g in 0..1) for (r in 0..1) for (v in listOf(r,g,b))
            bytes[i++] = ((if (invert) 1-v else v)*255).toByte()
        return bytes
    }
    @Test fun identityPreservesColorAndAlpha() {
        val pixel = 0x801287ee.toInt()
        assertEquals(pixel, NativeLut(2,cube(),1f,"normal").apply(pixel))
    }
    @Test fun invertedCubeInterpolatesAndBlends() {
        val pixel = 0xff204080.toInt()
        assertEquals(0xffdfbf7f.toInt(), NativeLut(2,cube(true),1f,"normal").apply(pixel))
        assertEquals(pixel, NativeLut(2,cube(true),0f,"normal").apply(pixel))
        val half = NativeLut(2,cube(true),0.5f,"normal").apply(pixel)
        assertTrue((half and 255) in 127..128)
    }
    @Test fun invalidPayloadIsRejected() {
        assertTrue(runCatching { NativeLut(2,ByteArray(23),1f,"normal") }.isFailure)
        assertTrue(runCatching { NativeLut(2,cube(),Float.NaN,"normal") }.isFailure)
    }
}
