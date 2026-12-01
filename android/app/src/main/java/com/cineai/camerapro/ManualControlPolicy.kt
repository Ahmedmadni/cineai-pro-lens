package com.cineai.camerapro

/** Validate a complete request against the currently selected sensor. */
internal object ManualControlPolicy {
    fun accepts(iso: Int?, shutter: Long?, focus: Float?, wb: Int?,
                isoRange: IntRange?, shutterRange: LongRange?, maxFocus: Float,
                whiteBalances: List<Int>): Boolean {
        if ((iso == null) != (shutter == null)) return false
        if (iso != null && (iso <= 0 || isoRange == null || iso !in isoRange)) return false
        if (shutter != null && (shutter <= 0 || shutterRange == null || shutter !in shutterRange)) return false
        if (focus != null && (!focus.isFinite() || !maxFocus.isFinite() || maxFocus <= 0f || focus < 0f || focus > maxFocus)) return false
        if (wb != null && wb !in whiteBalances) return false
        return true
    }
}
