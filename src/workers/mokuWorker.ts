/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import { loadMokuModelBytes } from '../utils/mokuModelCache';
import { MOKU_INPUT_SIZE } from '../utils/mokuPostprocess';

export type MokuWorkerRequest = {
  id: number;
  type: 'infer';
  pixelValues: Float32Array;
  wasmPaths: string;
};

export type MokuWorkerResponse =
  | { id: number; type: 'progress'; loaded: number; total: number | null }
  | { id: number; type: 'stage'; stage: 'loading-model' | 'initializing' | 'inferring' }
  | { id: number; type: 'result'; logits: Float32Array; predBoxes: Float32Array }
  | { id: number; type: 'error'; message: string };

let sessionPromise: Promise<ort.InferenceSession> | null = null;

async function getSession(
  id: number,
  wasmPaths: string
): Promise<ort.InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      ort.env.wasm.wasmPaths = wasmPaths;
      // 若環境不支援 SharedArrayBuffer（例如部分行動裝置），自動降級為單執行緒
      ort.env.wasm.numThreads =
        typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated
          ? Math.min(4, navigator.hardwareConcurrency || 2)
          : 1;

      self.postMessage({ id, type: 'stage', stage: 'loading-model' } satisfies MokuWorkerResponse);
      const modelBytes = await loadMokuModelBytes((progress) => {
        self.postMessage({
          id,
          type: 'progress',
          loaded: progress.loaded,
          total: progress.total,
        } satisfies MokuWorkerResponse);
      });

      self.postMessage({ id, type: 'stage', stage: 'initializing' } satisfies MokuWorkerResponse);
      return ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  return sessionPromise;
}

self.onmessage = async (event: MessageEvent<MokuWorkerRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== 'infer') return;

  let inputTensor: ort.Tensor | null = null;
  let outputs: ort.InferenceSession.OnnxValueMapType | null = null;

  try {
    const session = await getSession(msg.id, msg.wasmPaths);
    self.postMessage({ id: msg.id, type: 'stage', stage: 'inferring' } satisfies MokuWorkerResponse);

    inputTensor = new ort.Tensor('float32', msg.pixelValues, [
      1,
      3,
      MOKU_INPUT_SIZE,
      MOKU_INPUT_SIZE,
    ]);
    const inputName = session.inputNames[0] ?? 'pixel_values';
    outputs = await session.run({ [inputName]: inputTensor });

    const logitsTensor = outputs.logits ?? outputs[session.outputNames[0] ?? 'logits'];
    const boxesTensor = outputs.pred_boxes ?? outputs[session.outputNames[1] ?? 'pred_boxes'];
    if (!logitsTensor || !boxesTensor) {
      throw new Error('Moku 模型輸出張量缺失。');
    }

    const logits = new Float32Array(logitsTensor.data as Float32Array);
    const predBoxes = new Float32Array(boxesTensor.data as Float32Array);

    const response: MokuWorkerResponse = {
      id: msg.id,
      type: 'result',
      logits,
      predBoxes,
    };
    self.postMessage(response, [logits.buffer, predBoxes.buffer]);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ id: msg.id, type: 'error', message } satisfies MokuWorkerResponse);
  } finally {
    inputTensor?.dispose();
    if (outputs) {
      for (const tensor of Object.values(outputs)) {
        tensor.dispose();
      }
    }
  }
};
