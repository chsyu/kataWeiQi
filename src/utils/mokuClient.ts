import type { BoardSize } from '../types';
import type { CornerFractions } from './photoBoardCorners';
import {
  buildBoardFromMokuOutputs,
  getMokuThresholdsForSensitivity,
  MOKU_INPUT_SIZE,
  type MokuBoardRecognitionResult,
} from './mokuPostprocess';
import type { MokuWorkerRequest, MokuWorkerResponse } from '../workers/mokuWorker';

export type MokuProgressEvent =
  | { stage: 'loading-model'; loaded?: number; total?: number | null }
  | { stage: 'initializing' }
  | { stage: 'inferring' };

type PendingRequest = {
  resolve: (value: { logits: Float32Array; predBoxes: Float32Array }) => void;
  reject: (reason: unknown) => void;
  onProgress?: (event: MokuProgressEvent) => void;
};

let workerInstance: Worker | null = null;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest>();

function getMokuWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../workers/mokuWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerInstance.onmessage = (event: MessageEvent<MokuWorkerResponse>) => {
      const msg = event.data;
      const pending = pendingRequests.get(msg.id);
      if (!pending) return;

      if (msg.type === 'stage') {
        pending.onProgress?.({ stage: msg.stage });
      } else if (msg.type === 'progress') {
        pending.onProgress?.({
          stage: 'loading-model',
          loaded: msg.loaded,
          total: msg.total,
        });
      } else if (msg.type === 'result') {
        pendingRequests.delete(msg.id);
        pending.resolve({ logits: msg.logits, predBoxes: msg.predBoxes });
      } else if (msg.type === 'error') {
        pendingRequests.delete(msg.id);
        pending.reject(new Error(msg.message));
      }
    };
    workerInstance.onerror = (event) => {
      for (const [id, pending] of pendingRequests.entries()) {
        pendingRequests.delete(id);
        pending.reject(new Error(event.message || 'Moku Worker 發生錯誤'));
      }
      workerInstance?.terminate();
      workerInstance = null;
    };
  }
  return workerInstance;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入棋盤照片。'));
    img.src = url;
  });
}

/**
 * 將照片縮放至 640x640 並轉為 NCHW Float32 [0, 1] 張量（無 mean/std 正規化）。
 */
async function imageUrlToMokuTensor(url: string): Promise<Float32Array> {
  if (typeof document === 'undefined') {
    throw new Error('瀏覽器環境不支援影像前處理。');
  }
  const img = await loadImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = MOKU_INPUT_SIZE;
  canvas.height = MOKU_INPUT_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法取得 Canvas 2D 繪圖環境。');

  ctx.drawImage(img, 0, 0, MOKU_INPUT_SIZE, MOKU_INPUT_SIZE);
  const { data } = ctx.getImageData(0, 0, MOKU_INPUT_SIZE, MOKU_INPUT_SIZE);
  const area = MOKU_INPUT_SIZE * MOKU_INPUT_SIZE;
  const tensor = new Float32Array(3 * area);

  for (let i = 0; i < area; i++) {
    const rgbaIdx = i * 4;
    tensor[i] = (data[rgbaIdx] ?? 0) / 255;
    tensor[area + i] = (data[rgbaIdx + 1] ?? 0) / 255;
    tensor[2 * area + i] = (data[rgbaIdx + 2] ?? 0) / 255;
  }

  return tensor;
}

function resolveOrtWasmPaths(): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return new URL(`${normalized}ort/`, window.location.href).href;
}

/**
 * 使用 Moku ONNX 模型在 Web Worker 中自動辨識棋盤四角與黑白棋子。
 */
export async function recognizePhotoBoardWithMoku(
  photoUrl: string,
  boardSize: BoardSize,
  options: {
    sensitivity?: number;
    overrideCorners?: CornerFractions | null;
    onProgress?: (event: MokuProgressEvent) => void;
  } = {}
): Promise<MokuBoardRecognitionResult> {
  const pixelValues = await imageUrlToMokuTensor(photoUrl);
  const worker = getMokuWorker();
  const id = nextRequestId++;

  const rawOutputs = await new Promise<{ logits: Float32Array; predBoxes: Float32Array }>(
    (resolve, reject) => {
      pendingRequests.set(id, { resolve, reject, onProgress: options.onProgress });
      const request: MokuWorkerRequest = {
        id,
        type: 'infer',
        pixelValues,
        wasmPaths: resolveOrtWasmPaths(),
      };
      worker.postMessage(request, [pixelValues.buffer]);
    }
  );

  const thresholds = getMokuThresholdsForSensitivity(options.sensitivity ?? 50);
  return buildBoardFromMokuOutputs(rawOutputs.logits, rawOutputs.predBoxes, boardSize, {
    ...thresholds,
    overrideCorners: options.overrideCorners,
  });
}
