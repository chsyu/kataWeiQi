/**
 * Moku v3 ONNX 模型（kaya-go/moku-v3）的按需下載與 Cache API 離線快取工具。
 * 檔案大小約 80.8 MB，僅在使用者首次使用拍照辨識功能時下載並快取於本機。
 */

export const MOKU_MODEL_URL =
  'https://huggingface.co/kaya-go/moku-v3/resolve/main/model.onnx';
export const MOKU_MODEL_CACHE_NAME = 'kataweb-moku-model-v3';

export type MokuDownloadProgress = {
  loaded: number;
  total: number | null;
};

async function openModelCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(MOKU_MODEL_CACHE_NAME);
  } catch {
    return null;
  }
}

export async function isMokuModelCached(modelUrl = MOKU_MODEL_URL): Promise<boolean> {
  const cache = await openModelCache();
  if (!cache) return false;
  try {
    const match = await cache.match(modelUrl);
    return Boolean(match);
  } catch {
    return false;
  }
}

/**
 * 取得 Moku ONNX 模型位元組；優先讀取本機 Cache API，未快取時才從遠端串流下載。
 */
export async function loadMokuModelBytes(
  onProgress?: (progress: MokuDownloadProgress) => void,
  modelUrl = MOKU_MODEL_URL
): Promise<Uint8Array> {
  const cache = await openModelCache();
  if (cache) {
    try {
      const cached = await cache.match(modelUrl);
      if (cached) {
        const buffer = await cached.arrayBuffer();
        onProgress?.({ loaded: buffer.byteLength, total: buffer.byteLength });
        return new Uint8Array(buffer);
      }
    } catch {
      // 快取讀取失敗時改為重新下載
    }
  }

  const response = await fetch(modelUrl);
  if (!response.ok) {
    throw new Error(`無法下載 Moku 辨識模型（HTTP ${response.status}）`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const total = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : null;
  const safeTotal = total && Number.isFinite(total) && total > 0 ? total : null;

  let bytes: Uint8Array;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.({ loaded, total: safeTotal });
      }
    }

    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const buffer = await response.arrayBuffer();
    bytes = new Uint8Array(buffer);
    onProgress?.({ loaded: bytes.byteLength, total: bytes.byteLength });
  }

  if (cache) {
    try {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await cache.put(
        modelUrl,
        new Response(copy.buffer, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(bytes.byteLength),
          },
        })
      );
    } catch {
      // 儲存空間不足時略過寫入快取，不影響本次推論
    }
  }

  return bytes;
}
