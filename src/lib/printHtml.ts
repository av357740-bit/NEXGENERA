// src/lib/printHtml.ts
// Safe 1-click A4 Print and Download helper.
// In standard web browsers: uses hidden same-origin iframe and Blob download.
// In Android APK WebView: bridges directly to native Android PrintManager and DownloadManager via window.AndroidBridge.

declare global {
  interface Window {
    AndroidBridge?: {
      onThemeChanged?: (isDark: boolean) => void;
      printPage?: (htmlContent: string, docTitle: string) => void;
      downloadFile?: (fileUrlOrData: string, filename: string, mimeType: string) => void;
    };
  }
}

export function printHtmlString(html: string, docTitle?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !html) return false;

  // 1. Native Android APK Bridge
  if (window.AndroidBridge && typeof window.AndroidBridge.printPage === 'function') {
    try {
      window.AndroidBridge.printPage(html, docTitle || document.title || 'NextGenEra Document');
      return true;
    } catch {
      // Fall through to browser iframe
    }
  }

  // 2. Browser Iframe Print
  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const cleanup = () => {
      window.setTimeout(() => {
        try {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        } catch {
          // ignore
        }
      }, 2000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // ignore print dialog blocks in headless environments
      } finally {
        cleanup();
      }
    };
    iframe.srcdoc = html;
    return true;
  } catch {
    return false;
  }
}

export function downloadHtmlString(html: string, filename: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !html) return false;
  const safeFilename = filename.endsWith('.html') ? filename : `${filename}.html`;

  // 1. Native Android APK Bridge
  if (window.AndroidBridge && typeof window.AndroidBridge.downloadFile === 'function') {
    try {
      const dataUri = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
      window.AndroidBridge.downloadFile(dataUri, safeFilename, 'text/html');
      return true;
    } catch {
      // Fall through to browser Blob download
    }
  }

  // 2. Browser Blob Download
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}

export async function printExportUrl(exportUrl: string, docTitle?: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const res = await fetch(exportUrl, { credentials: 'same-origin' });
    if (!res.ok) return false;
    const html = await res.text();
    return printHtmlString(html, docTitle);
  } catch {
    return false;
  }
}
