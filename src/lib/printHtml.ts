// src/lib/printHtml.ts
// Safe 1-click A4 Print helper using a hidden same-origin iframe (never calls window.open).

export function printHtmlString(html: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !html) return false;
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
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.html') ? filename : `${filename}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}

export async function printExportUrl(exportUrl: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const res = await fetch(exportUrl, { credentials: 'same-origin' });
    if (!res.ok) return false;
    const html = await res.text();
    return printHtmlString(html);
  } catch {
    return false;
  }
}
