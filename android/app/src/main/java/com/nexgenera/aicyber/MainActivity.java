package com.nexgenera.aicyber;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.Window;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import androidx.webkit.WebViewAssetLoader;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/**
 * NextGenEra AI Cyber — Lightweight Android APK Shell (v3.2.0)
 * - Loads live portal URL (BuildConfig.PORTAL_URL) when online for real-time Jobs, CA, Mocks & Free AI Hub.
 * - Automatically falls back to bundled offline Vite dist/ assets (assets/www/) when offline or unreachable,
 *   serving root-relative /assets/*, /icons/*, /src/assets/* and React SPA routes cleanly with zero blank screens.
 * - Applies Android 15 (targetSdk 35) edge-to-edge WindowInsets padding so header & bottom nav never clip.
 * - Shows a compact native "Offline Mode · Tap to Reconnect" top bar whenever running from offline cache.
 * - Opens external official .gov.in / PDF links cleanly in the system browser.
 */
public class MainActivity extends AppCompatActivity {

    private static final String OFFLINE_HOST = "appassets.androidplatform.net";
    private static final String OFFLINE_FALLBACK_URL = "https://" + OFFLINE_HOST + "/";

    private WebView webView;
    private SwipeRefreshLayout swipeRefresh;
    private TextView offlineBanner;
    private WebViewAssetLoader assetLoader;
    private String portalHost = "";
    private boolean usingOfflineFallback = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // --- FIX (15-12-2026): system bar colours follow the phone's light / dark mode,
        // so no dark strips appear above the header or below the bottom navigation.
        boolean isDarkMode = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        final int chromeColor = isDarkMode ? Color.parseColor("#00122E") : Color.WHITE;

        Window window = getWindow();
        window.setStatusBarColor(chromeColor);
        window.setNavigationBarColor(chromeColor);
        WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(window, window.getDecorView());
        if (insetsController != null) {
            // dark icons on light background, light icons on dark background
            insetsController.setAppearanceLightStatusBars(!isDarkMode);
            insetsController.setAppearanceLightNavigationBars(!isDarkMode);
        }

        Uri portalUri = Uri.parse(BuildConfig.PORTAL_URL);
        if (portalUri != null && portalUri.getHost() != null) {
            portalHost = portalUri.getHost().toLowerCase(Locale.US);
        }

        // Mount custom SPA-aware asset handler on "/" -> maps cleanly into android/app/src/main/assets/www/
        // so Vite root-relative "/assets/*.js", "/assets/*.css", "/icons/*", and client routes like "/jobs" work 100% offline.
        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(OFFLINE_HOST)
                .addPathHandler("/", new SpaAssetsPathHandler(getAssets(), "www"))
                .build();

        LinearLayout rootContainer = new LinearLayout(this);
        rootContainer.setOrientation(LinearLayout.VERTICAL);
        rootContainer.setBackgroundColor(chromeColor);
        rootContainer.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Android 15 (targetSdk 35) Edge-to-Edge safe insets so top header & bottom bar never overlap system bars
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return windowInsets;
        });

        offlineBanner = new TextView(this);
        offlineBanner.setText("Offline Mode · Tap to Reconnect Live Portal");
        offlineBanner.setTextColor(Color.parseColor("#67E8F9"));
        offlineBanner.setBackgroundColor(Color.parseColor("#0A2540"));
        offlineBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        offlineBanner.setTypeface(Typeface.DEFAULT_BOLD);
        offlineBanner.setGravity(Gravity.CENTER);
        int padH = dpToPx(12);
        int padV = dpToPx(8);
        offlineBanner.setPadding(padH, padV, padH, padV);
        offlineBanner.setVisibility(View.GONE);
        offlineBanner.setOnClickListener(v -> attemptReconnectLivePortal());
        rootContainer.addView(offlineBanner, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        swipeRefresh = new SwipeRefreshLayout(this);
        swipeRefresh.setColorSchemeColors(Color.parseColor("#007DA8"), Color.parseColor("#01E8FC"));
        swipeRefresh.setBackgroundColor(chromeColor);

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        swipeRefresh.addView(webView);
        rootContainer.addView(swipeRefresh, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1.0f
        ));
        setContentView(rootContainer);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(isNetworkOnline()
                ? WebSettings.LOAD_DEFAULT
                : WebSettings.LOAD_CACHE_ELSE_NETWORK);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request
            ) {
                Uri url = request.getUrl();
                if (url != null && OFFLINE_HOST.equalsIgnoreCase(url.getHost())) {
                    return assetLoader.shouldInterceptRequest(url);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request
            ) {
                Uri url = request.getUrl();
                if (url == null) return false;
                String scheme = url.getScheme() != null ? url.getScheme().toLowerCase(Locale.US) : "";
                String host = url.getHost() != null ? url.getHost().toLowerCase(Locale.US) : "";

                if ("https".equals(scheme) && (host.equals(portalHost) || OFFLINE_HOST.equals(host))) {
                    return false;
                }
                // External links (.gov.in notifications, PDFs, YouTube, AI tools) open cleanly in system browser
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, url);
                    startActivity(intent);
                } catch (Exception ignored) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                swipeRefresh.setRefreshing(false);
                boolean isLocalFallback = url != null && url.startsWith("https://" + OFFLINE_HOST);
                usingOfflineFallback = isLocalFallback;
                updateOfflineBannerVisibility();
            }

            @Override
            public void onReceivedError(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request,
                    @NonNull WebResourceError error
            ) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame() && !usingOfflineFallback) {
                    switchToOfflineFallback(view);
                }
            }

            @Override
            public void onReceivedHttpError(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request,
                    @NonNull WebResourceResponse errorResponse
            ) {
                super.onReceivedHttpError(view, request, errorResponse);
                int status = errorResponse.getStatusCode();
                if (request.isForMainFrame() && !usingOfflineFallback && (status >= 500 || status == 404)) {
                    switchToOfflineFallback(view);
                }
            }
        });

        swipeRefresh.setOnRefreshListener(() -> {
            if (isNetworkOnline()) {
                usingOfflineFallback = false;
                updateOfflineBannerVisibility();
                webView.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
                String current = webView.getUrl();
                if (current == null || current.startsWith("https://" + OFFLINE_HOST)) {
                    webView.loadUrl(BuildConfig.PORTAL_URL);
                } else {
                    webView.reload();
                }
            } else {
                swipeRefresh.setRefreshing(false);
                updateOfflineBannerVisibility();
            }
        });

        // Allow swipe refresh only when scrolled to very top
        swipeRefresh.setOnChildScrollUpCallback((parent, child) -> webView.getScrollY() > 0);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else if (isNetworkOnline()) {
            usingOfflineFallback = false;
            webView.loadUrl(BuildConfig.PORTAL_URL);
        } else {
            usingOfflineFallback = true;
            webView.loadUrl(OFFLINE_FALLBACK_URL);
        }
        updateOfflineBannerVisibility();
    }

    private void switchToOfflineFallback(@NonNull WebView view) {
        usingOfflineFallback = true;
        updateOfflineBannerVisibility();
        view.getSettings().setCacheMode(WebSettings.LOAD_CACHE_ELSE_NETWORK);
        view.loadUrl(OFFLINE_FALLBACK_URL);
    }

    private void attemptReconnectLivePortal() {
        if (!isNetworkOnline()) {
            Toast.makeText(this, "Still offline — please enable Mobile Data or Wi-Fi", Toast.LENGTH_SHORT).show();
            return;
        }
        usingOfflineFallback = false;
        updateOfflineBannerVisibility();
        swipeRefresh.setRefreshing(true);
        webView.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
        webView.loadUrl(BuildConfig.PORTAL_URL);
    }

    private void updateOfflineBannerVisibility() {
        if (offlineBanner != null) {
            offlineBanner.setVisibility(usingOfflineFallback ? View.VISIBLE : View.GONE);
        }
    }

    private int dpToPx(int dp) {
        return Math.round(dp * getResources().getDisplayMetrics().density);
    }

    private boolean isNetworkOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && (
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                            || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                            || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
            );
        } catch (Exception e) {
            return true;
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    /**
     * Serves Vite production dist/ files bundled inside assets/www/ at root "/"
     * and falls back to www/index.html for SPA client routes (/jobs, /exam-prep, /ai-hub, etc.).
     */
    private static final class SpaAssetsPathHandler implements WebViewAssetLoader.PathHandler {
        private final AssetManager assets;
        private final String baseDir;

        SpaAssetsPathHandler(@NonNull AssetManager assets, @NonNull String baseDir) {
            this.assets = assets;
            this.baseDir = baseDir;
        }

        @Nullable
        @Override
        public WebResourceResponse handle(@NonNull String path) {
            String clean = path.startsWith("/") ? path.substring(1) : path;
            if (clean.isEmpty()) {
                clean = "index.html";
            }
            // Prevent path traversal
            if (clean.contains("..")) {
                return null;
            }
            try {
                InputStream stream = assets.open(baseDir + "/" + clean);
                return new WebResourceResponse(guessMimeType(clean), "UTF-8", stream);
            } catch (IOException notFound) {
                // If it's a client-side SPA route (no file extension), serve index.html
                boolean looksLikeFile = clean.contains(".") && !clean.endsWith("/");
                if (!looksLikeFile) {
                    try {
                        InputStream indexStream = assets.open(baseDir + "/index.html");
                        return new WebResourceResponse("text/html", "UTF-8", indexStream);
                    } catch (IOException ignored) {
                        return null;
                    }
                }
                return null;
            }
        }

        @NonNull
        private static String guessMimeType(@NonNull String fileName) {
            String lower = fileName.toLowerCase(Locale.US);
            if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
            if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
            if (lower.endsWith(".css")) return "text/css";
            if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json";
            if (lower.endsWith(".svg")) return "image/svg+xml";
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
            if (lower.endsWith(".webp")) return "image/webp";
            if (lower.endsWith(".gif")) return "image/gif";
            if (lower.endsWith(".ico")) return "image/x-icon";
            if (lower.endsWith(".woff2")) return "font/woff2";
            if (lower.endsWith(".woff")) return "font/woff";
            if (lower.endsWith(".ttf")) return "font/ttf";
            if (lower.endsWith(".xml")) return "application/xml";
            return "application/octet-stream";
        }
    }
}
