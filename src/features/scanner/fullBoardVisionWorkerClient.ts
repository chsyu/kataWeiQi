/**
 * 主執行緒呼叫 OpenCV 全盤辨識：實際運算在 Worker，取消時 terminate。
 */

import { loadImageDataFromUrl } from './imageData';
import { resetOpenCvLoadState } from './opencvLoader';
import type { BoardVisionResult, FullBoardVisionOptions } from './types';
import type {
  OpenCvBoardWorkerRequest,
  OpenCvBoardWorkerResponse,
} from '../../workers/opencvBoardWorker';

let worker: Worker | null = null;
let nextId = 1;
let activeId: number | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../../workers/opencvBoardWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return worker;
}

/** 立刻中止進行中的 OpenCV Worker（取消辨識時呼叫）。 */
export function cancelFullBoardOpenCvWorker(): void {
  activeId = null;
  if (worker) {
    try {
      worker.terminate();
    } catch {
      // ignore
    }
    worker = null;
  }
  resetOpenCvLoadState();
}

/**
 * 在 Worker 中跑 OpenCV 全盤辨識；逾時或取消會 terminate Worker。
 */
export async function recognizeFullBoardFromImageUrlInWorker(
  url: string,
  opts: FullBoardVisionOptions,
): Promise<BoardVisionResult> {
  if (typeof Worker === 'undefined') {
    throw new Error('此環境不支援 Web Worker，無法安全執行 OpenCV');
  }

  const image = await loadImageDataFromUrl(url, { maxSide: opts.maxSide ?? 720 });
  // 複製 buffer，避免 ImageData 被轉移後主執行緒不可用
  const copy = new Uint8ClampedArray(image.data);
  const buffer = copy.buffer;

  const id = nextId++;
  activeId = id;
  const loadTimeoutMs = opts.loadTimeoutMs ?? 8000;
  const w = getWorker();

  return new Promise<BoardVisionResult>((resolve, reject) => {
    const timer = self.setTimeout(() => {
      if (activeId !== id) return;
      cancelFullBoardOpenCvWorker();
      reject(new Error('OpenCV 網格擬合逾時'));
    }, loadTimeoutMs);

    const onMessage = (event: MessageEvent<OpenCvBoardWorkerResponse>) => {
      const msg = event.data;
      if (!msg || msg.id !== id) return;
      cleanup();
      if (activeId !== id) {
        reject(new Error('已取消辨識'));
        return;
      }
      activeId = null;
      if (msg.type === 'result') {
        resolve(msg.result);
        return;
      }
      reject(new Error(msg.message || 'OpenCV Worker 失敗'));
    };

    const onError = (event: ErrorEvent) => {
      cleanup();
      if (activeId !== id) {
        reject(new Error('已取消辨識'));
        return;
      }
      activeId = null;
      cancelFullBoardOpenCvWorker();
      reject(new Error(event.message || 'OpenCV Worker 錯誤'));
    };

    const cleanup = () => {
      self.clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    };

    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);

    const request: OpenCvBoardWorkerRequest = {
      type: 'recognize',
      id,
      width: image.width,
      height: image.height,
      buffer,
      boardSize: opts.boardSize,
      loadTimeoutMs,
    };
    w.postMessage(request, [buffer]);
  });
}
