/**
 * 拍照掃描偏好（獨立 localStorage，不塞進 GameSettings）。
 * OpenCV 預設關閉：手機 WASM 易卡住，需使用者明確開啟。
 */

export const SCANNER_PREFS_STORAGE_KEY = 'kataweb:scanner:prefs:v1';

export type ScannerPrefs = {
  /** 完整盤是否允許 OpenCV Hough（預設 false） */
  enableOpenCv: boolean;
};

export const DEFAULT_SCANNER_PREFS: ScannerPrefs = {
  enableOpenCv: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeScannerPrefs(raw: unknown): ScannerPrefs {
  if (!isPlainObject(raw)) return { ...DEFAULT_SCANNER_PREFS };
  return {
    enableOpenCv: raw.enableOpenCv === true,
  };
}

export function loadScannerPrefs(): ScannerPrefs {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SCANNER_PREFS };
  try {
    const text = localStorage.getItem(SCANNER_PREFS_STORAGE_KEY);
    if (!text) return { ...DEFAULT_SCANNER_PREFS };
    return normalizeScannerPrefs(JSON.parse(text) as unknown);
  } catch {
    return { ...DEFAULT_SCANNER_PREFS };
  }
}

export function saveScannerPrefs(prefs: ScannerPrefs): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SCANNER_PREFS_STORAGE_KEY, JSON.stringify(normalizeScannerPrefs(prefs)));
  } catch {
    // 私密模式／額度滿：忽略
  }
}

export function setScannerEnableOpenCv(enable: boolean): ScannerPrefs {
  const next = { ...loadScannerPrefs(), enableOpenCv: Boolean(enable) };
  saveScannerPrefs(next);
  return next;
}

/** 完整盤是否應嘗試 OpenCV（僅看開關；與裝置無關）。 */
export function shouldAttemptOpenCv(prefs: Pick<ScannerPrefs, 'enableOpenCv'>): boolean {
  return prefs.enableOpenCv === true;
}
