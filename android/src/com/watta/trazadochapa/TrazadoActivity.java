package com.watta.trazadochapa;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/** The single app page and all calculators ship inside this package. */
public final class TrazadoActivity extends Activity {
    private static final String PAGE = "file:///android_asset/index.html";
    private WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(248, 251, 249));
        android.view.Window window = getWindow();
        window.setStatusBarColor(Color.rgb(233, 241, 238));
        window.setNavigationBarColor(Color.rgb(233, 241, 238));
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(android.view.View view, WindowInsets insets) {
                Insets pad = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return insets;
            }});
        }
        try { web = new WebView(this); }
        catch (RuntimeException unavailable) {
            TextView notice = new TextView(this);
            notice.setText("No se puede abrir Trazado de chapa. Comprueba que Android System WebView esté instalado y actualizado.");
            notice.setTextSize(17);
            notice.setPadding(24, 24, 24, 24);
            root.addView(notice);
            setContentView(root);
            return;
        }
        web.setBackgroundColor(Color.rgb(248, 251, 249));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setUseWideViewPort(true);
        AppUpdates updates = new AppUpdates(this);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (request.isForMainFrame() && request.hasGesture() && "trazado://opciones".equals(url)
                    && PAGE.equals(v.getUrl())) {
                    updates.open();
                    return true;
                }
                return !PAGE.equals(url);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        // The decor is attached now. Never ask PhoneWindow for its controller
        // before the decor exists (some tablet builds crash instead of returning null).
        if (Build.VERSION.SDK_INT >= 30) root.post(new Runnable() {
            @Override public void run() {
                if (!root.isAttachedToWindow()) return;
                android.view.WindowInsetsController bars = root.getWindowInsetsController();
                if (bars != null) {
                    int light = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                             | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    bars.setSystemBarsAppearance(light, light);
                }
            }
        });
        root.requestApplyInsets();
        web.loadUrl(PAGE);
    }

    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){var p=document.getElementById('editor'), s=document.getElementById('sketch');"
           + "if(p&&!p.hidden){document.getElementById('backHome').click();return true;}"
           + "if(s&&!s.hidden){document.getElementById('sketchBack').click();return true;}return false;})()",
           new android.webkit.ValueCallback<String>() {
             @Override public void onReceiveValue(String result) { if (!"true".equals(result)) finish(); }
           });
    }

    @Override protected void onDestroy() {
        if (web != null) {
            web.stopLoading();
            if (web.getParent() instanceof FrameLayout) ((FrameLayout)web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
