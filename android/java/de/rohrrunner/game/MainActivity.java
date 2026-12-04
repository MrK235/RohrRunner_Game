package de.rohrrunner.game;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Schlanke Hülle um die Web-App: lädt die gebündelten Dateien aus den Assets in einer
 * WebView und stellt dem Spiel Vibration, Teilen und die Zurück-Taste bereit.
 */
public class MainActivity extends Activity {
    private static final String START_URL = "file:///android_asset/www/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0F1F25);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);

        web.addJavascriptInterface(new Bridge(), "RRNative");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // Nur die eigenen Dateien laden, nie fremde Seiten in dieser WebView.
                return url == null || !url.startsWith("file:///android_asset/");
            }
        });

        merkeEreignis(getIntent());
        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(START_URL);
        }
    }

    private String startEreignis = null;

    /** Ereignis aus einer angetippten Benachrichtigung merken */
    private void merkeEreignis(Intent i) {
        if (i != null && i.hasExtra(Bereitschaft.EXTRA_ID)) {
            startEreignis = i.getStringExtra(Bereitschaft.EXTRA_ID);
            i.removeExtra(Bereitschaft.EXTRA_ID);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        merkeEreignis(intent);
        if (startEreignis != null && web != null) {
            String id = startEreignis.replaceAll("[^A-Za-z0-9_-]", "");
            startEreignis = null;
            web.evaluateJavascript("window.RROeffne && window.RROeffne('" + id + "')", null);
        }
    }

    /** Brücke zum Spiel (window.RRNative). */
    public class Bridge {
        /** Plant die Bereitschafts-Benachrichtigungen neu: [{id, zeit, titel, text}] */
        @JavascriptInterface
        public void plane(String json) {
            Bereitschaft.plane(MainActivity.this, json);
        }

        /** Ab Android 13 muss der Nutzer Benachrichtigungen erlauben */
        @JavascriptInterface
        public boolean erlaubnis() {
            if (Build.VERSION.SDK_INT < 33) return true;
            final String recht = "android.permission.POST_NOTIFICATIONS";
            if (checkSelfPermission(recht) == PackageManager.PERMISSION_GRANTED) return true;
            runOnUiThread(new Runnable() { public void run() { requestPermissions(new String[] { recht }, 7); } });
            return false;
        }

        /** Ereignis, über das die App geöffnet wurde (einmalig), sonst leer */
        @JavascriptInterface
        public String startEreignis() {
            String id = startEreignis;
            startEreignis = null;
            return id == null ? "" : id;
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                v.vibrate(Math.max(1, Math.min(ms, 200)));
            }
        }

        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(send, "Ergebnis teilen"));
        }
    }

    @Override
    public void onBackPressed() {
        // Das Spiel entscheidet: Overlay schließen, Menü öffnen oder App in den Hintergrund.
        web.evaluateJavascript("(window.RRBack ? window.RRBack() : false)", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"true".equals(value)) {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.RRPause && window.RRPause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
        }
        super.onDestroy();
    }
}
