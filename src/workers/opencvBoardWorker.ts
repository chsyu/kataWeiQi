/// <reference lib="webworker" />
/**
 * OpenCV 全盤辨識 Worker：主執行緒可 terminate 立刻中止，避免 WASM 卡住 UI。
 */

import { recognizeFullBoardFromImageData } from '../features/scanner/fullBoardVision';
import type { BoardVisionResult } from '../features/scanner/types';

export type OpenCvBoardWorkerRequest = {
  type: 'recognize';
  id: number;
  width: number;
  height: number;
  /** RGBA buffer */
  buffer: ArrayBuffer;
  boardSize: 9 | 13 | 19;
  loadTimeoutMs: number;
};

export type OpenCvBoardWorkerResponse =
  | { type: 'result'; id: number; result: BoardVisionResult }
  | { type: 'error'; id: number; message: string };

function toImageData(width: number, height: number, buffer: ArrayBuffer): ImageData {
  const data = new Uint8ClampedArray(buffer);
  if (typeof ImageData !== 'undefined') {
    try {
      return new ImageData(data, width, height);
    } catch {
      // fall through
    }
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}

self.onmessage = async (event: MessageEvent<OpenCvBoardWorkerRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== 'recognize') return;
  const { id, width, height, buffer, boardSize, loadTimeoutMs } = msg;
  try {
    const image = toImageData(width, height, buffer);
    const result = await recognizeFullBoardFromImageData(image, {
      boardSize,
      loadTimeoutMs,
    });
    const response: OpenCvBoardWorkerResponse = { type: 'result', id, result };
    self.postMessage(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const response: OpenCvBoardWorkerResponse = { type: 'error', id, message };
    self.postMessage(response);
  }
};

export {};
