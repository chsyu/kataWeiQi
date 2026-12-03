/**
 * 動態載入 @techstark/opencv-js，僅在掃描功能開啟時佔用記憶體。
 * iPhone Safari 上 WASM 常卡住或阻塞主執行緒，載入失敗會清掉快取以便回退。
 */

import { withTimeout } from './withTimeout';

// OpenCV.js 型別宣告不完全，執行期以 Mat 就緒為準
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OpenCvModule = any;

let cvPromise: Promise<OpenCvModule> | null = null;
let cvFailed = false;

/**
 * 裝置是否「建議」謹慎使用 OpenCV（iOS Safari WASM 易卡住）。
 * 不再強制跳過：是否執行改由使用者開關 `enableOpenCv` 決定；
 * 此函式僅供 UI 警告文案。
 */
export function shouldWarnOpenCvOnThisDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // iPhone / iPad / iPod；含「要求桌面網站」仍帶 Macintosh + touch
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (/Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1) {
    return true;
  }
  return false;
}

/** @deprecated 改用 shouldWarnOpenCvOnThisDevice；保留別名以免舊呼叫處炸掉 */
export function shouldSkipOpenCvOnThisDevice(): boolean {
  return shouldWarnOpenCvOnThisDevice();
}

function waitForRuntime(cv: OpenCvModule, timeoutMs: number): Promise<OpenCvModule> {
  return new Promise((resolve, reject) => {
    const ready = () => typeof cv?.Mat === 'function';
    if (ready()) {
      resolve(cv);
      return;
    }

    const started = Date.now();
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      fn();
    };

    const prev = cv.onRuntimeInitialized as (() => void) | undefined;
    cv.onRuntimeInitialized = () => {
      try {
        prev?.();
      } finally {
        finish(() => resolve(cv));
      }
    };

    const timer = setInterval(() => {
      if (ready()) {
        finish(() => resolve(cv));
        return;
      }
      if (Date.now() - started > timeoutMs) {
        finish(() => reject(new Error('OpenCV.js 初始化逾時')));
      }
    }, 30);
  });
}

/**
 * 取得已就緒的 OpenCV 模組（單例快取）。
 * @param timeoutMs 含 dynamic import + WASM init 的總時限
 */
export function loadOpenCv(timeoutMs = 8000): Promise<OpenCvModule> {
  if (cvFailed) {
    return Promise.reject(new Error('OpenCV.js 先前載入失敗'));
  }
  if (!cvPromise) {
    cvPromise = withTimeout(
      import('@techstark/opencv-js').then((mod) => {
        const cv = (mod as { default?: OpenCvModule }).default ?? mod;
        return waitForRuntime(cv, timeoutMs);
      }),
      timeoutMs,
      'OpenCV.js 載入逾時',
    ).catch((error) => {
      cvPromise = null;
      cvFailed = true;
      throw error;
    });
  }
  return cvPromise;
}

/** 允許下次重試（例如使用者手動再按辨識）。 */
export function resetOpenCvLoadState(): void {
  cvFailed = false;
  cvPromise = null;
}
