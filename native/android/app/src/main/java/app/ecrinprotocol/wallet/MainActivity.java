package app.ecrinprotocol.wallet;

import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    // If Android stops the screen's drawing process (low memory), reload the wallet instead of closing the app.
    // The wallet is stored on the phone, so nothing is lost. More than three times within a minute: let Android close it.
    private static long firstGoneAt = 0;
    private static int goneCount = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EcrinSecurePlugin.class);
        super.onCreate(savedInstanceState);
        // The recent-apps view shows no picture of the wallet (Android 13 and up), like the iPhone app's cover.
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false);
        if (bridge == null) return;
        // Behind the page, until it draws: the theme's own colour, so opening never flashes another one.
        String look = getSharedPreferences("ecrin", MODE_PRIVATE).getString("look", "ecrin");
        int bg = "dark".equals(look) ? 0xFF08090C : "light".equals(look) ? 0xFFF4F6FA : 0xFF08134A;
        getWindow().setBackgroundDrawable(new ColorDrawable(bg));
        if (bridge.getWebView() != null) bridge.getWebView().setBackgroundColor(bg);
        // Back button and back gesture: the wallet closes what's on top (a screen, a step, a sheet). Only on the
        // home screen with nothing open does the app go to the background (it stays open, as Android users expect).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = bridge.getWebView();
                if (wv == null) { moveTaskToBack(true); return; }
                wv.evaluateJavascript("(globalThis.ecrinBack && globalThis.ecrinBack()) ? 1 : 0", (v) -> {
                    if (!"1".equals(v)) moveTaskToBack(true);
                });
            }
        });
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                long now = SystemClock.elapsedRealtime();
                if (now - firstGoneAt > 60_000) { firstGoneAt = now; goneCount = 0; }
                if (++goneCount > 3) return false;
                ViewGroup parent = (ViewGroup) view.getParent();
                if (parent != null) parent.removeView(view);
                view.destroy();
                runOnUiThread(MainActivity.this::recreate);
                return true;
            }
        });
    }
}
