package app.ecrinprotocol.wallet;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Keeps recovery words and private keys out of screenshots, and out of the clipboard after a minute. */
@CapacitorPlugin(name = "EcrinSecure")
public class EcrinSecurePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private ClipboardManager.OnPrimaryClipChangedListener watch;
    private Runnable clear;

    /** on: words or a key are on screen, so no screenshot, screen recording or recent-apps picture of them. */
    @PluginMethod
    public void guard(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /** The wallet's current theme: the next opening starts in its colour (Android 12 and up keep a theme per app). */
    @PluginMethod
    public void setLook(PluginCall call) {
        final String look = call.getString("look", "ecrin");
        getContext().getSharedPreferences("ecrin", Context.MODE_PRIVATE).edit().putString("look", look).apply();
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 31) getActivity().getSplashScreen().setSplashScreenTheme(
                "dark".equals(look) ? R.style.AppTheme_Launch_Dark : "light".equals(look) ? R.style.AppTheme_Launch_Light : R.style.AppTheme_NoActionBarLaunch);
            call.resolve();
        });
    }

    /** Copies a secret, marked sensitive (Android hides it in the copy preview), and clears it after a while unless
     *  something else was copied in between. */
    @PluginMethod
    public void copySecret(PluginCall call) {
        final String text = call.getString("text");
        final int seconds = call.getInt("seconds", 60);
        if (text == null || text.isEmpty()) { call.reject("Nothing to copy"); return; }
        main.post(() -> {
            final ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null) { call.reject("No clipboard"); return; }
            if (clear != null) main.removeCallbacks(clear);
            if (watch != null) cm.removePrimaryClipChangedListener(watch);
            ClipData clip = ClipData.newPlainText("", text);
            PersistableBundle extras = new PersistableBundle();
            extras.putBoolean(Build.VERSION.SDK_INT >= 33 ? ClipDescription.EXTRA_IS_SENSITIVE : "android.content.extra.IS_SENSITIVE", true);
            clip.getDescription().setExtras(extras);
            try { cm.setPrimaryClip(clip); } catch (RuntimeException e) { call.reject("Couldn't copy"); return; }
            clear = () -> {
                if (watch != null) cm.removePrimaryClipChangedListener(watch);
                watch = null; clear = null;
                try {
                    if (Build.VERSION.SDK_INT >= 28) cm.clearPrimaryClip(); else cm.setPrimaryClip(ClipData.newPlainText("", ""));
                } catch (RuntimeException ignored) { }
            };
            final Runnable mine = clear;
            main.postDelayed(mine, seconds * 1000L);
            // Another copy in the meantime is left alone. (Added a moment later: our own copy also reports a change.)
            main.postDelayed(() -> {
                if (clear != mine) return;
                watch = () -> { main.removeCallbacks(mine); if (watch != null) cm.removePrimaryClipChangedListener(watch); watch = null; if (clear == mine) clear = null; };
                cm.addPrimaryClipChangedListener(watch);
            }, 500);
            call.resolve();
        });
    }
}
