import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SCANNER_PREFS,
  SCANNER_PREFS_STORAGE_KEY,
  loadScannerPrefs,
  normalizeScannerPrefs,
  saveScannerPrefs,
  setScannerEnableOpenCv,
  shouldAttemptOpenCv,
} from '../src/features/scanner/scannerPrefs';

describe('scannerPrefs', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults enableOpenCv to false', () => {
    expect(DEFAULT_SCANNER_PREFS.enableOpenCv).toBe(false);
    expect(normalizeScannerPrefs(undefined).enableOpenCv).toBe(false);
    expect(normalizeScannerPrefs({ enableOpenCv: 'yes' }).enableOpenCv).toBe(false);
    expect(shouldAttemptOpenCv(DEFAULT_SCANNER_PREFS)).toBe(false);
    expect(shouldAttemptOpenCv({ enableOpenCv: true })).toBe(true);
  });

  it('persists enableOpenCv when explicitly set', () => {
    setScannerEnableOpenCv(true);
    expect(loadScannerPrefs().enableOpenCv).toBe(true);
    expect(shouldAttemptOpenCv(loadScannerPrefs())).toBe(true);
    setScannerEnableOpenCv(false);
    expect(loadScannerPrefs().enableOpenCv).toBe(false);
    expect(shouldAttemptOpenCv(loadScannerPrefs())).toBe(false);
  });

  it('saveScannerPrefs writes normalized JSON', () => {
    saveScannerPrefs({ enableOpenCv: true });
    const raw = JSON.parse(store.get(SCANNER_PREFS_STORAGE_KEY) ?? '{}') as {
      enableOpenCv?: boolean;
    };
    expect(raw.enableOpenCv).toBe(true);
  });
});
