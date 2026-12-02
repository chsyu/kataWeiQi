import type { BoardSize } from '../types';
import type { CornerFractions } from './photoBoardCorners';
import {
  buildBoardFromMokuOutputs,
  getMokuThresholdsForSensitivity,
  MOKU_DEFAULT_SENSITIVITY,
  MOKU_INPUT_SIZE,
  remapStonesWithCorners,
  type MokuBoardRecognitionResult,
  type MokuDetectionPoint,
} from './mokuPostprocess';
import type { MokuWorkerRequest, MokuWorkerResponse } from '../workers/mokuWorker';

export type MokuProgressEvent =
  | { stage: 'loading-model'; loaded?: number; total?: number | null }
  | { stage: 'initializing' }
  | { stage: 'inferring' };

type PendingRequest = {
  resolve: (value: {
    logits: Float32Array;
    predBoxes: Float32Array;
    cornerPoints: Float32Array | null;
  }) => void;
  reject: (reason: unknown) => void;
  onProgress?: (event: MokuProgressEvent) => void;
};

type CachedInference = {
  logits: Float32Array;
  predBoxes: Float32Array;
  cornerPoints: Float32Array | null;
  rawBlackStones: MokuDetectionPoint[];
  rawWhiteStones: MokuDetectionPoint[];
  corners: CornerFractions | null;
};

let workerInstance: Worker | null = null;
let nextRequestId = 1;
const pendingRequests = new Map<number, PendingRequest>();
let lastInference: CachedInference | null = null;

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
        pending.resolve({
          logits: msg.logits,
          predBoxes: msg.predBoxes,
          cornerPoints: msg.cornerPoints,
        });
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
 * 與 Kaya 相同：squash resize（非 letterbox）。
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

  const rawOutputs = await new Promise<{
    logits: Float32Array;
    predBoxes: Float32Array;
    cornerPoints: Float32Array | null;
  }>((resolve, reject) => {
    pendingRequests.set(id, { resolve, reject, onProgress: options.onProgress });
    const request: MokuWorkerRequest = {
      id,
      type: 'infer',
      pixelValues,
      wasmPaths: resolveOrtWasmPaths(),
    };
    worker.postMessage(request, [pixelValues.buffer]);
  });

  const thresholds = getMokuThresholdsForSensitivity(options.sensitivity ?? MOKU_DEFAULT_SENSITIVITY);
  const result = buildBoardFromMokuOutputs(rawOutputs.logits, rawOutputs.predBoxes, boardSize, {
    ...thresholds,
    overrideCorners: options.overrideCorners,
    cornerPoints: rawOutputs.cornerPoints,
  });

  lastInference = {
    logits: rawOutputs.logits,
    predBoxes: rawOutputs.predBoxes,
    cornerPoints: rawOutputs.cornerPoints,
    rawBlackStones: result.rawBlackStones,
    rawWhiteStones: result.rawWhiteStones,
    corners: result.corners,
  };

  return result;
}

/**
 * 以快取的推論結果重新映射棋子（調整角點或靈敏度時不必重跑 ONNX）。
 */
export function refilterCachedMokuRecognition(
  boardSize: BoardSize,
  options: {
    sensitivity?: number;
    overrideCorners?: CornerFractions | null;
  } = {}
): MokuBoardRecognitionResult | null {
  if (!lastInference) return null;

  const thresholds = getMokuThresholdsForSensitivity(options.sensitivity ?? MOKU_DEFAULT_SENSITIVITY);
  const result = buildBoardFromMokuOutputs(lastInference.logits, lastInference.predBoxes, boardSize, {
    ...thresholds,
    overrideCorners: options.overrideCorners ?? lastInference.corners,
    cornerPoints: lastInference.cornerPoints,
  });

  lastInference = {
    ...lastInference,
    rawBlackStones: result.rawBlackStones,
    rawWhiteStones: result.rawWhiteStones,
    corners: result.corners ?? lastInference.corners,
  };
  return result;
}

/** 僅用快取原始偵測點 + 指定角點重映射（拖曳角點時）。 */
export function remapCachedMokuStones(
  corners: CornerFractions,
  boardSize: BoardSize,
  sensitivity = MOKU_DEFAULT_SENSITIVITY
) {
  if (!lastInference) return null;
  const { stoneThreshold } = getMokuThresholdsForSensitivity(sensitivity);
  return remapStonesWithCorners(
    lastInference.rawBlackStones,
    lastInference.rawWhiteStones,
    corners,
    boardSize,
    stoneThreshold
  );
}

/** 供局部題圖估格數：讀取快取的原始棋子／角點（無快取時為 null）。 */
export function getCachedMokuRawDetections(): {
  rawBlackStones: readonly MokuDetectionPoint[];
  rawWhiteStones: readonly MokuDetectionPoint[];
  corners: CornerFractions | null;
} | null {
  if (!lastInference) return null;
  return {
    rawBlackStones: lastInference.rawBlackStones,
    rawWhiteStones: lastInference.rawWhiteStones,
    corners: lastInference.corners,
  };
}

export function clearMokuInferenceCache(): void {
  lastInference = null;
}
