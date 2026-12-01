package com.getcapacitor.myapp;

import static org.junit.Assert.*;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Installed-package smoke checks; no camera permission or sensor required. */
@RunWith(AndroidJUnit4.class)
public class ExampleInstrumentedTest {
    private Context target() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }

    @Test
    public void installedPackageHasExpectedIdentity() {
        Context app = target();
        assertEquals("com.cineai.camerapro.debug", app.getPackageName());
        assertNotEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE);
        assertEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        Intent launcher = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        assertNotNull(launcher);
        assertNotNull(launcher.getComponent());
        assertEquals("com.cineai.camerapro.MainActivity", launcher.getComponent().getClassName());
    }

    @Test
    public void nativeCameraActivitiesArePrivateAndRotationAware() throws Exception {
        Context app = target();
        for (String name : new String[]{"NativePhotoActivity", "NativeVideoActivity", "NativeRawActivity"}) {
            ActivityInfo activity = app.getPackageManager().getActivityInfo(
                new ComponentName(app, "com.cineai.camerapro." + name), 0);
            assertTrue(name, activity.enabled);
            assertFalse(name, activity.exported);
            assertEquals(name, ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR, activity.screenOrientation);
            assertNotEquals(name, 0, activity.configChanges & ActivityInfo.CONFIG_ORIENTATION);
            assertNotEquals(name, 0, activity.configChanges & ActivityInfo.CONFIG_SCREEN_SIZE);
        }
    }

    @Test
    public void fileProviderIsPrivateAndScopedToPackage() {
        Context app = target();
        ProviderInfo provider = app.getPackageManager().resolveContentProvider(
            app.getPackageName() + ".fileprovider", PackageManager.GET_META_DATA);
        assertNotNull(provider);
        assertFalse(provider.exported);
        assertTrue(provider.grantUriPermissions);
    }
}
