/**
 * What to tell a reader when downloading / loading model weights in the browser fails.
 *
 * Official KataGo training weights on media.katagotraining.org send no
 * `Access-Control-Allow-Origin` (and no CORP), so a cross-origin `fetch` from
 * this COEP-isolated app comes back `TypeError: Failed to fetch`. GitHub
 * release assets are similarly unreadable from script for the same reason.
 *
 * Same-origin `/models/...` paths and `blob:` local picks work. Recovery is:
 * use the row's "Download" link (top-level navigation), then "Choose local weights".
 */
export const MODEL_CORS_DOWNLOAD_HINT =
  'Download blocked by the browser (CORS). Use "Download" to save the file yourself, then "Choose local weights".';

export const MODEL_CORS_DOWNLOAD_HINT_ZH =
  '瀏覽器因 CORS 無法直接抓取遠端權重。請先按「下載」存到本機，再按「選擇本機權重檔」。';

export const MODEL_MISSING_LOCAL_HINT =
  'Strong b18 weights are not on this device yet. Run a build fetch, or use Download then Choose local weights.';

export const MODEL_MISSING_LOCAL_HINT_ZH =
  '本機尚未準備強力 b18 權重。請重新建置以下載，或按「下載」後再「選擇本機權重檔」。';

export function describeModelDownloadError(error: unknown, lang: 'zh-TW' | 'en' = 'en'): string {
  const message = error instanceof Error ? error.message : String(error ?? 'Download failed.');
  const lower = message.toLowerCase();
  // Worker HTTP errors look like "Failed to fetch model: 404 Not Found".
  if (/failed to fetch model:\s*404\b/i.test(message)) {
    return lang === 'zh-TW' ? MODEL_MISSING_LOCAL_HINT_ZH : MODEL_MISSING_LOCAL_HINT;
  }
  // Opaque browser CORS / network failure (no status code).
  if (lower === 'failed to fetch' || lower.includes('failed to fetch')) {
    return lang === 'zh-TW' ? MODEL_CORS_DOWNLOAD_HINT_ZH : MODEL_CORS_DOWNLOAD_HINT;
  }
  return message;
}

/** True when an analysis/engine error should be rewritten for model loading. */
export function isModelFetchFailureMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return lower === 'failed to fetch' || lower.includes('failed to fetch model');
}
