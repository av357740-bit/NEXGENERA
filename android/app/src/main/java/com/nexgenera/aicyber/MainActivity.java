package com.nexgenera.aicyber;

import android.annotation.SuppressLint;
import android.app.DownloadManager;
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
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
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
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/**
 * NextGenEra AI Cyber — Lightweight Android APK Shell (v3.2.1)
 * - True Edge-to-Edge Full Screen: WebView spans 100% of the display with transparent status/navigation bars.
 * - Dynamic Two-Way Theme Sync: Status bar & navigation bar icons automatically switch between dark (on white)
 *   and light (on dark navy) as the user toggles theme or system mode changes, eliminating inverted bar colors.
 * - Dynamic Safe-Area Injection: Injects exact status & gesture bar insets into CSS (--safe-area-top, --safe-area-bottom)
 *   so header & bottom navigation pad smoothly without cutoffs or black letterbox borders.
 * - Loads live portal URL (BuildConfig.PORTAL_URL) when online for real-time Jobs, CA, Mocks & Free AI Hub.
 * - Automatically falls back to bundled offline Vite dist/ assets (assets/www/) when offline or unreachable.
 */
public class MainActivity extends AppCompatActivity {

    private static final String OFFLINE_HOST = "appassets.androidplatform.net";
    private static final String OFFLINE_FALLBACK_URL = "https://" + OFFLINE_HOST + "/";

    private LinearLayout rootContainer;
    private WebView webView;
    private SwipeRefreshLayout swipeRefresh;
    private TextView offlineBanner;
    private WebViewAssetLoader assetLoader;
    private String portalHost = "";
    private boolean usingOfflineFallback = false;
    private int currentTopInsetPx = 0;
    private boolean currentIsDark = false;

    /**
     * JavaScript Interface exposed to the web portal as window.AndroidBridge
     * Enables two-way theme sync, native Android PrintManager printing, and DownloadManager file saving.
     */
    public class WebAppInterface {
        @JavascriptInterface
        public void onThemeChanged(boolean isDark) {
            runOnUiThread(() -> updateTheme(isDark));
        }

        @JavascriptInterface
        public void printPage(String htmlContent, String docTitle) {
            runOnUiThread(() -> triggerNativePrint(htmlContent, docTitle));
        }

        @JavascriptInterface
        public void downloadFile(String fileUrlOrData, String filename, String mimeType) {
            runOnUiThread(() -> triggerNativeDownload(fileUrlOrData, filename, mimeType));
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // 1. Enable true Edge-to-Edge rendering (Full Screen)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }

        Uri portalUri = Uri.parse(BuildConfig.PORTAL_URL);
        if (portalUri != null && portalUri.getHost() != null) {
            portalHost = portalUri.getHost().toLowerCase(Locale.US);
        }

        // Mount custom SPA-aware asset handler on "/" -> maps cleanly into android/app/src/main/assets/www/
        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(OFFLINE_HOST)
                .addPathHandler("/", new SpaAssetsPathHandler(getAssets(), "www"))
                .build();

        rootContainer = new LinearLayout(this);
        rootContainer.setOrientation(LinearLayout.VERTICAL);
        rootContainer.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Edge-to-Edge: Keep rootContainer at 0 padding so WebView renders 100% Full Screen,
        // while injecting system safe area insets into the web page via CSS variables.
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            currentTopInsetPx = bars.top;
            updateOfflineBannerPadding();

            view.setPadding(0, 0, 0, 0);

            float density = getResources().getDisplayMetrics().density;
            int topDp = Math.round(bars.top / density);
            int bottomDp = Math.round(bars.bottom / density);
            injectSafeAreaInsets(topDp, bottomDp);

            return windowInsets;
        });

        offlineBanner = new TextView(this);
        offlineBanner.setText("Offline Mode · Tap to Reconnect Live Portal");
        offlineBanner.setTextColor(Color.parseColor("#67E8F9"));
        offlineBanner.setBackgroundColor(Color.parseColor("#0A2540"));
        offlineBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        offlineBanner.setTypeface(Typeface.DEFAULT_BOLD);
        offlineBanner.setGravity(Gravity.CENTER);
        updateOfflineBannerPadding();
        offlineBanner.setVisibility(View.GONE);
        offlineBanner.setOnClickListener(v -> attemptReconnectLivePortal());
        rootContainer.addView(offlineBanner, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        swipeRefresh = new SwipeRefreshLayout(this);
        swipeRefresh.setColorSchemeColors(Color.parseColor("#007DA8"), Color.parseColor("#01E8FC"));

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

        // Register two-way JavaScript bridge
        webView.addJavascriptInterface(new WebAppInterface(), "AndroidBridge");

        // Initialize theme matching current system configuration
        int nightMode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        boolean initialDark = (nightMode == Configuration.UI_MODE_NIGHT_YES);
        updateTheme(initialDark);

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

                // Re-evaluate dark mode from DOM class
                view.evaluateJavascript("document.documentElement.classList.contains('dark')", value -> {
                    boolean isDark = "true".equalsIgnoreCase(value);
                    updateTheme(isDark);
                });

                // Re-inject safe area insets
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(rootContainer);
                if (insets != null) {
                    Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
                    float density = getResources().getDisplayMetrics().density;
                    int topDp = Math.round(bars.top / density);
                    int bottomDp = Math.round(bars.bottom / density);
                    injectSafeAreaInsets(topDp, bottomDp);
                }

                // Polyfill window.print inside WebView so page print calls dispatch through AndroidBridge
                view.evaluateJavascript(
                        "if (!window.__nativePrintInjected) {" +
                        "  window.__nativePrintInjected = true;" +
                        "  window.print = function() {" +
                        "    if (window.AndroidBridge && window.AndroidBridge.printPage) {" +
                        "      window.AndroidBridge.printPage('', document.title);" +
                        "    }" +
                        "  };" +
                        "}", null
                );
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

        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            String guessedName = URLUtil.guessFileName(url, contentDisposition, mimetype);
            triggerNativeDownload(url, guessedName, mimetype);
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

    private void updateTheme(boolean isDark) {
        currentIsDark = isDark;
        int bgColor = isDark ? Color.parseColor("#0B1120") : Color.parseColor("#FFFFFF");

        if (rootContainer != null) {
            rootContainer.setBackgroundColor(bgColor);
        }
        if (swipeRefresh != null) {
            swipeRefresh.setBackgroundColor(bgColor);
        }
        if (webView != null) {
            webView.setBackgroundColor(bgColor);
        }

        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);

            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                // In Light Mode (isDark == false): icons must be DARK so they contrast on white
                // In Dark Mode (isDark == true): icons must be LIGHT (white) so they contrast on dark navy
                controller.setAppearanceLightStatusBars(!isDark);
                controller.setAppearanceLightNavigationBars(!isDark);
            }
        }
    }

    private void injectSafeAreaInsets(int topDp, int bottomDp) {
        if (webView != null) {
            String js = String.format(Locale.US,
                    "(function(){" +
                    "document.documentElement.style.setProperty('--safe-area-top', '%dpx');" +
                    "document.documentElement.style.setProperty('--safe-area-bottom', '%dpx');" +
                    "})();",
                    topDp, bottomDp);
            webView.evaluateJavascript(js, null);
        }
    }

    private void updateOfflineBannerPadding() {
        if (offlineBanner != null) {
            int padH = dpToPx(12);
            int padTop = currentTopInsetPx > 0 ? currentTopInsetPx + dpToPx(6) : dpToPx(8);
            int padBottom = dpToPx(8);
            offlineBanner.setPadding(padH, padTop, padH, padBottom);
        }
    }

    private int dpToPx(int dp) {
        return Math.round(dp * getResources().getDisplayMetrics().density);
    }

    private void triggerNativePrint(@Nullable String htmlContent, @Nullable String docTitle) {
        try {
            PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
            if (printManager == null) {
                Toast.makeText(this, "Printing is not supported on this device", Toast.LENGTH_SHORT).show();
                return;
            }
            String title = (docTitle != null && !docTitle.trim().isEmpty())
                    ? docTitle.trim().replaceAll("[^a-zA-Z0-9_.-]", "_")
                    : "NextGenEra_Document";

            if (htmlContent != null && !htmlContent.trim().isEmpty()) {
                // Render off-screen WebView to print provided HTML string
                WebView printWebView = new WebView(this);
                printWebView.getSettings().setJavaScriptEnabled(true);
                printWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        try {
                            PrintDocumentAdapter adapter = printWebView.createPrintDocumentAdapter(title);
                            printManager.print(title, adapter, new PrintAttributes.Builder().build());
                        } catch (Exception e) {
                            Toast.makeText(MainActivity.this, "Print error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                        }
                    }
                });
                printWebView.loadDataWithBaseURL("https://" + OFFLINE_HOST + "/", htmlContent, "text/html", "UTF-8", null);
            } else if (webView != null) {
                // Print the currently loaded webView page
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(title);
                printManager.print(title, adapter, new PrintAttributes.Builder().build());
            }
        } catch (Exception e) {
            Toast.makeText(this, "Unable to initiate printing: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    private void triggerNativeDownload(@Nullable String fileUrlOrData, @Nullable String filename, @Nullable String mimeType) {
        if (fileUrlOrData == null || fileUrlOrData.trim().isEmpty()) return;
        try {
            String name = (filename != null && !filename.trim().isEmpty())
                    ? filename.trim()
                    : "NextGenEra_Download_" + System.currentTimeMillis() + ".html";
            String mime = (mimeType != null && !mimeType.trim().isEmpty()) ? mimeType.trim() : "text/html";

            if (fileUrlOrData.startsWith("data:") || fileUrlOrData.startsWith("blob:")) {
                saveDataUriOrContentToDownloads(fileUrlOrData, name, mime);
            } else {
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    Uri downloadUri = Uri.parse(fileUrlOrData);
                    DownloadManager.Request request = new DownloadManager.Request(downloadUri);
                    request.setMimeType(mime);
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                    request.setTitle(name);
                    request.setDescription("Downloading " + name);
                    dm.enqueue(request);
                    Toast.makeText(this, "Download started: " + name, Toast.LENGTH_SHORT).show();
                } else {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(fileUrlOrData));
                    startActivity(intent);
                }
            }
        } catch (Exception e) {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(fileUrlOrData));
                startActivity(intent);
            } catch (Exception ignored) {
                Toast.makeText(this, "Download error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
            }
        }
    }

    private void saveDataUriOrContentToDownloads(String dataUriOrContent, String filename, String mimeType) {
        try {
            byte[] bytes;
            if (dataUriOrContent.startsWith("data:")) {
                int commaIndex = dataUriOrContent.indexOf(',');
                if (commaIndex > -1) {
                    String meta = dataUriOrContent.substring(5, commaIndex);
                    String payload = dataUriOrContent.substring(commaIndex + 1);
                    if (meta.contains(";base64")) {
                        bytes = Base64.decode(payload, Base64.DEFAULT);
                    } else {
                        bytes = Uri.decode(payload).getBytes("UTF-8");
                    }
                } else {
                    bytes = dataUriOrContent.getBytes("UTF-8");
                }
            } else {
                bytes = dataUriOrContent.getBytes("UTF-8");
            }

            File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (downloadsDir != null) {
                if (!downloadsDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    downloadsDir.mkdirs();
                }
                File targetFile = new File(downloadsDir, filename);
                try (FileOutputStream fos = new FileOutputStream(targetFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                Toast.makeText(this, "Saved to Downloads: " + filename, Toast.LENGTH_LONG).show();

                Intent scanIntent = new Intent(Intent.ACTION_MEDIA_SCANNER_SCAN_FILE);
                scanIntent.setData(Uri.fromFile(targetFile));
                sendBroadcast(scanIntent);
            }
        } catch (Exception e) {
            Toast.makeText(this, "Save file failed: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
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
