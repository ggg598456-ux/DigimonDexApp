package com.digimondex.timestranger;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;

public class MainActivity extends Activity {
    private WebView web;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(7,18,37));
        getWindow().getDecorView().setSystemUiVisibility(0);
        web = new WebView(this);
        setContentView(web);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            web.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars()
                );
                android.view.ViewGroup.MarginLayoutParams params =
                    (android.view.ViewGroup.MarginLayoutParams) v.getLayoutParams();
                if (params.leftMargin != bars.left ||
                    params.topMargin != bars.top ||
                    params.rightMargin != bars.right ||
                    params.bottomMargin != bars.bottom) {
                    params.setMargins(bars.left, bars.top, bars.right, bars.bottom);
                    v.setLayoutParams(params);
                }
                return insets;
            });
            web.requestApplyInsets();
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setDefaultTextEncodingName("UTF-8");
        web.addJavascriptInterface(this, "AndroidTheme");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("file".equals(uri.getScheme())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
                return true;
            }
        });
        web.loadUrl("file:///android_asset/original.html");
    }
    @android.webkit.JavascriptInterface
    public boolean isSystemDarkMode() {
        int mode = getResources().getConfiguration().uiMode
            & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        return mode == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }

    @android.webkit.JavascriptInterface
    public void setAppTheme(String theme) {
        runOnUiThread(() -> {
            boolean light = "light".equals(theme);
            int flags = light
                ? android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                : 0;
            int color = android.graphics.Color.parseColor(
                light ? "#f4f7fc" : "#071225"
            );
            getWindow().getDecorView().setBackgroundColor(color);
            android.view.View content = findViewById(android.R.id.content);
            if (content != null) content.setBackgroundColor(color);
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController controller =
                    getWindow().getInsetsController();
                if (controller != null) {
                    controller.setSystemBarsAppearance(
                        light ? android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS : 0,
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    );
                }
            } else {
                getWindow().getDecorView().setSystemUiVisibility(flags);
            }
        });
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        if (web != null) {
            web.evaluateJavascript(
                "if(window.refreshSystemTheme)window.refreshSystemTheme();",
                null
            );
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){if(!document.body.classList.contains('graph-fullscreen'))return false;document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true;})()",
            result -> {
                if (!"true".equals(result)) {
                    if (web.canGoBack()) web.goBack();
                    else MainActivity.super.onBackPressed();
                }
            }
        );
    }
    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
