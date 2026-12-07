package com.cineai.camerapro

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ThermalPolicyTest {
    @Test fun stopsOnlyForCriticalOrWorse() {
        for (status in listOf(null, -1, 0, 1, 2, 3, 7)) assertFalse(ThermalPolicy.shouldStop(status))
        for (status in 4..6) assertTrue(ThermalPolicy.shouldStop(status))
    }
}
