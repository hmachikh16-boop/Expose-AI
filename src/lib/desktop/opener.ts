import { isDesktopRuntime } from './runtime';

/**
 * Open a web or app URL with the operating system handler.
 *
 * Inside the Tauri shell (desktop and Android) we use the official opener
 * plugin so links leave the webview instead of navigating away from the app.
 * In a normal browser we fall back to window.open.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (isDesktopRuntime()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch {
      // Fall through to the browser fallback if the native opener is unavailable.
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
