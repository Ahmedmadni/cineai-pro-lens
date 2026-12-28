package com.cineai.camerapro;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.GrantPermissionRule;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Proves the bundled React camera page handles real gallery UI events in the installed APK.
 * This is a DOM interaction test, not a camera-sensor or image-quality test.
 */
@RunWith(AndroidJUnit4.class)
public class CameraUiSmokeTest {
    @Rule
    public GrantPermissionRule permission = GrantPermissionRule.grant(
        Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO);

    private static final String GALLERY_BUTTON =
        "document.querySelector('button[aria-label=\"المعرض\"]')";
    // With a missing camera stream the app renders the gallery browser instead
    // of the empty-library overlay. Both must offer an actionable close button.
    private static final String CLOSE_GALLERY =
        "(document.querySelector('button[aria-label=\"إغلاق المعرض\"]') || " +
        "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'الرجوع إلى الكاميرا'))";

    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch finished = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> {
            WebView webView = activity.getBridge().getWebView();
            webView.evaluateJavascript(script, value -> {
                result.set(value);
                finished.countDown();
            });
        });
        assertTrue("Installed WebView did not return a JavaScript result", finished.await(8, TimeUnit.SECONDS));
        return result.get();
    }

    private void waitFor(ActivityScenario<MainActivity> scenario, String script, String message) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 40_000;
        while (SystemClock.elapsedRealtime() < deadline) {
            if ("true".equals(evaluate(scenario, script))) return;
            SystemClock.sleep(250);
        }
        assertEquals(message, "true", evaluate(scenario, script));
    }

    @Test
    public void installedReactCameraOpensAndClosesGallery() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            // The real camera screen and its accessible controls must render.
            waitFor(scenario, "Boolean(" + GALLERY_BUTTON + ")", "Camera gallery button missing");
            // Click only while gallery is closed; static HTML without hydration
            // will never respond to the click and the test will fail.
            waitFor(scenario,
                "(() => { if (" + CLOSE_GALLERY + ") return true; " +
                "const button = " + GALLERY_BUTTON + "; if (button) button.click(); return false; })()",
                "Gallery did not open from its camera-screen button");
            waitFor(scenario,
                "(() => { const close = " + CLOSE_GALLERY + "; " +
                "if (close) { close.click(); return false; } return Boolean(" + GALLERY_BUTTON + "); })()",
                "Gallery did not close and return to camera");
        }
    }
}
