package com.cineai.camerapro;

import static org.junit.Assert.*;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Runtime smoke checks, independent of camera/microphone sensor availability. */
@RunWith(AndroidJUnit4.class)
public class RuntimeSmokeTest {
    private Context target() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }

    private byte[] readAll(InputStream input) throws Exception {
        assertNotNull(input);
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            return out.toByteArray();
        }
    }

    @Test
    public void bundledOfflineEntryPointAndConfigurationExist() throws Exception {
        Context app = target();
        String html = new String(readAll(app.getAssets().open("public/index.html")), StandardCharsets.UTF_8);
        assertTrue("Local HTML entry point is empty", html.length() > 100);
        assertTrue("Missing HTML document", html.toLowerCase(java.util.Locale.ROOT).contains("<html"));
        JSONObject config = new JSONObject(new String(
            readAll(app.getAssets().open("capacitor.config.json")), StandardCharsets.UTF_8));
        JSONObject server = config.optJSONObject("server");
        assertTrue("Production shell must not depend on a remote server URL",
            server == null || server.optString("url", "").isEmpty());
    }

    @Test
    public void mainActivityStartsWithRestrictedWebView() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge());
                WebView webView = activity.getBridge().getWebView();
                assertNotNull(webView);
                assertTrue(webView.getSettings().getJavaScriptEnabled());
                assertTrue(webView.getSettings().getDomStorageEnabled());
                assertFalse(webView.getSettings().getAllowFileAccess());
                assertFalse(webView.getSettings().getAllowContentAccess());
            });
        }
    }

    @Test
    public void providerReturnsExactBytesFromShareCache() throws Exception {
        Context app = target();
        File file = File.createTempFile("cineai-share-", ".bin", app.getCacheDir());
        byte[] expected = {0, 1, 2, 42, (byte) 255};
        try {
            try (FileOutputStream out = new FileOutputStream(file)) { out.write(expected); }
            Uri uri = FileProvider.getUriForFile(app, app.getPackageName() + ".fileprovider", file);
            assertEquals("content", uri.getScheme());
            assertEquals(app.getPackageName() + ".fileprovider", uri.getAuthority());
            assertArrayEquals(expected, readAll(app.getContentResolver().openInputStream(uri)));
        } finally {
            file.delete();
        }
    }

    @Test
    public void providerRejectsPrivateInternalFiles() throws Exception {
        Context app = target();
        File privateFile = File.createTempFile("cineai-private-", ".bin", app.getFilesDir());
        try {
            try {
                FileProvider.getUriForFile(app, app.getPackageName() + ".fileprovider", privateFile);
                fail("Private internal files must not be shareable through FileProvider");
            } catch (IllegalArgumentException expected) {
                // No configured root covers the internal files directory.
            }
        } finally {
            privateFile.delete();
        }
    }
}
