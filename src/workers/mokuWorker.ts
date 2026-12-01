/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import { loadMokuModelBytes } from '../utils/mokuModelCache';
import { MOKU_INPUT_SIZE, MOKU_NUM_QUERIES } from '../utils/mokuPostprocess';

export type MokuWorkerRequest = {
  id: number;
  type: 'infer';
  pixelValues: Float32Array;
  wasmPaths: string;
};

export type MokuWorkerResponse =
  | { id: number; type: 'progress'; loaded: number; total: number | null }
  | { id: number; type: 'stage'; stage: 'loading-model' | 'initializing' | 'inferring' }
  | {
      id: number;
      type: 'result';
      logits: Float32Array;
      predBoxes: Float32Array;
      cornerPoints: Float32Array | null;
    }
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
      const modelBuffer = modelBytes.buffer.slice(
        modelBytes.byteOffset,
        modelBytes.byteOffset + modelBytes.byteLength
      );

      const levels: Array<'all' | 'basic' | 'disabled'> = ['all', 'basic', 'disabled'];
      let session: ort.InferenceSession | null = null;
      for (const level of levels) {
        try {
          session = await ort.InferenceSession.create(modelBuffer, {
            executionProviders: ['wasm'],
            graphOptimizationLevel: level,
          });
          break;
        } catch {
          // 某些平台對 RT-DETR 圖最佳化不相容，改試下一階
        }
      }

      if (!session) {
        const freeDimensionOverrides: Record<string, number> = {
          batch_size: 1,
          Gatherlogits_dim_1: MOKU_NUM_QUERIES,
          Gatherpred_boxes_dim_1: MOKU_NUM_QUERIES,
          Gatherpred_boxes_dim_2: 4,
        };
        for (const level of levels) {
          try {
            session = await ort.InferenceSession.create(modelBuffer, {
              executionProviders: ['wasm'],
              graphOptimizationLevel: level,
              freeDimensionOverrides,
            });
            break;
          } catch (err) {
            if (level === 'disabled') throw err;
          }
        }
      }

      if (!session) {
        throw new Error('無法初始化 Moku ONNX 工作階段。');
      }
      return session;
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
    const cornerTensor = outputs.corner_points;
    const cornerPoints = cornerTensor
      ? new Float32Array(cornerTensor.data as Float32Array)
      : null;

    const transfer: Transferable[] = [logits.buffer, predBoxes.buffer];
    if (cornerPoints) transfer.push(cornerPoints.buffer);

    const response: MokuWorkerResponse = {
      id: msg.id,
      type: 'result',
      logits,
      predBoxes,
      cornerPoints,
    };
    self.postMessage(response, transfer);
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
