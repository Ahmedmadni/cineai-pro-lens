package com.cineai.camerapro

import kotlin.math.floor
import kotlin.math.roundToInt

/** RGB8 trilinear sampling, red axis fastest, matching the web shader's LUT stage. */
internal class NativeLut(private val size: Int, private val rgb: ByteArray, private val intensity: Float, private val blend: String) {
    init {
        require(size in 2..33 && rgb.size == size * size * size * 3)
        require(intensity.isFinite() && intensity in 0f..1f)
        require(blend in setOf("normal", "multiply", "screen", "overlay", "soft-light"))
    }
    private fun at(r: Int, g: Int, b: Int, channel: Int): Float =
        (rgb[((b * size + g) * size + r) * 3 + channel].toInt() and 255) / 255f
    private fun mix(a: Float, b: Float, t: Float) = a + (b - a) * t
    private fun channel(r: Int, g: Int, b: Int, c: Int): Float {
        val x = r * (size - 1) / 255f; val y = g * (size - 1) / 255f; val z = b * (size - 1) / 255f
        val x0 = floor(x).toInt(); val y0 = floor(y).toInt(); val z0 = floor(z).toInt()
        val x1 = (x0 + 1).coerceAtMost(size - 1); val y1 = (y0 + 1).coerceAtMost(size - 1); val z1 = (z0 + 1).coerceAtMost(size - 1)
        val dx = x - x0; val dy = y - y0; val dz = z - z0
        val low = mix(mix(at(x0,y0,z0,c), at(x1,y0,z0,c), dx), mix(at(x0,y1,z0,c), at(x1,y1,z0,c), dx), dy)
        val high = mix(mix(at(x0,y0,z1,c), at(x1,y0,z1,c), dx), mix(at(x0,y1,z1,c), at(x1,y1,z1,c), dx), dy)
        return mix(low, high, dz)
    }
    private fun grade(original: Int, mapped: Float): Int {
        val base = original / 255f
        val result = when (blend) {
            "multiply" -> base * mapped
            "screen" -> 1f - (1f-base)*(1f-mapped)
            "overlay" -> if (base < 0.5f) 2f*base*mapped else 1f-2f*(1f-base)*(1f-mapped)
            "soft-light" -> (1f-2f*mapped)*base*base + 2f*mapped*base
            else -> mapped
        }
        return (mix(base, result, intensity).coerceIn(0f,1f)*255f).roundToInt()
    }
    fun apply(pixel: Int): Int {
        if (intensity == 0f) return pixel
        val r = (pixel ushr 16) and 255; val g = (pixel ushr 8) and 255; val b = pixel and 255
        return (pixel and 0xff000000.toInt()) or (grade(r, channel(r,g,b,0)) shl 16) or
            (grade(g, channel(r,g,b,1)) shl 8) or grade(b, channel(r,g,b,2))
    }
}
