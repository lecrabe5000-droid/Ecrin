package app.ecrinprotocol.wallet;

import android.os.Bundle;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    // If Android stops the screen's drawing process (low memory), reload the wallet instead of closing the app.
    // The wallet is stored on the phone, so nothing is lost. More than three times within a minute: let Android close it.
    private static long firstGoneAt = 0;
    private static int goneCount = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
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
