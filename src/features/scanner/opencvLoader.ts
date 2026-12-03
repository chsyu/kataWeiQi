/**
 * 動態載入 @techstark/opencv-js，僅在掃描功能開啟時佔用記憶體。
 */

// OpenCV.js 型別宣告不完全，執行期以 Mat 就緒為準
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OpenCvModule = any;

let cvPromise: Promise<OpenCvModule> | null = null;

function waitForRuntime(cv: OpenCvModule, timeoutMs = 30000): Promise<OpenCvModule> {
  return new Promise((resolve, reject) => {
    const ready = () => typeof cv?.Mat === 'function';
    if (ready()) {
      resolve(cv);
      return;
    }

    const started = Date.now();
    const prev = cv.onRuntimeInitialized as (() => void) | undefined;
    cv.onRuntimeInitialized = () => {
      try {
        prev?.();
      } finally {
        resolve(cv);
      }
    };

    const timer = setInterval(() => {
      if (ready()) {
        clearInterval(timer);
        resolve(cv);
        return;
      }
      if (Date.now() - started > timeoutMs) {
        clearInterval(timer);
        reject(new Error('OpenCV.js 初始化逾時'));
      }
    }, 30);
  });
}

/** 取得已就緒的 OpenCV 模組（單例快取）。 */
export function loadOpenCv(): Promise<OpenCvModule> {
  if (!cvPromise) {
    cvPromise = import('@techstark/opencv-js')
      .then((mod) => {
        const cv = (mod as { default?: OpenCvModule }).default ?? mod;
        return waitForRuntime(cv);
      })
      .catch((error) => {
        cvPromise = null;
        throw error;
      });
  }
  return cvPromise;
}
