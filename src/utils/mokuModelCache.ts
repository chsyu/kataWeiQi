/**
 * Moku ONNX 模型的按需下載與 Cache API 離線快取工具。
 * 優先使用 kaya-go/moku-v4；若下載或載入失敗則回退 moku-v3。
 */

export const MOKU_MODEL_URL_V4 =
  'https://huggingface.co/kaya-go/moku-v4/resolve/main/model.onnx';
export const MOKU_MODEL_URL_V3 =
  'https://huggingface.co/kaya-go/moku-v3/resolve/main/model.onnx';
export const MOKU_MODEL_URL = MOKU_MODEL_URL_V4;
export const MOKU_MODEL_CACHE_NAME = 'kataweb-moku-model-v4';
export const MOKU_MODEL_CACHE_NAME_V3 = 'kataweb-moku-model-v3';

export type MokuDownloadProgress = {
  loaded: number;
  total: number | null;
};

async function openModelCache(cacheName: string): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(cacheName);
  } catch {
    return null;
  }
}

async function readCachedModel(
  cacheName: string,
  modelUrl: string,
  onProgress?: (progress: MokuDownloadProgress) => void
): Promise<Uint8Array | null> {
  const cache = await openModelCache(cacheName);
  if (!cache) return null;
  try {
    const cached = await cache.match(modelUrl);
    if (!cached) return null;
    const buffer = await cached.arrayBuffer();
    onProgress?.({ loaded: buffer.byteLength, total: buffer.byteLength });
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

async function writeCachedModel(cacheName: string, modelUrl: string, bytes: Uint8Array): Promise<void> {
  const cache = await openModelCache(cacheName);
  if (!cache) return;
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

async function downloadModelBytes(
  modelUrl: string,
  onProgress?: (progress: MokuDownloadProgress) => void
): Promise<Uint8Array> {
  const response = await fetch(modelUrl);
  if (!response.ok) {
    throw new Error(`無法下載 Moku 辨識模型（HTTP ${response.status}）`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const total = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : null;
  const safeTotal = total && Number.isFinite(total) && total > 0 ? total : null;

  if (!response.body) {
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    onProgress?.({ loaded: bytes.byteLength, total: bytes.byteLength });
    return bytes;
  }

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

  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function isMokuModelCached(modelUrl = MOKU_MODEL_URL): Promise<boolean> {
  const cacheName = modelUrl.includes('moku-v3') ? MOKU_MODEL_CACHE_NAME_V3 : MOKU_MODEL_CACHE_NAME;
  const cache = await openModelCache(cacheName);
  if (!cache) return false;
  try {
    return Boolean(await cache.match(modelUrl));
  } catch {
    return false;
  }
}

/**
 * 取得 Moku ONNX 模型位元組；優先 v4 快取／下載，失敗時回退 v3。
 */
export async function loadMokuModelBytes(
  onProgress?: (progress: MokuDownloadProgress) => void,
  modelUrl = MOKU_MODEL_URL
): Promise<Uint8Array> {
  const primaryCache = modelUrl.includes('moku-v3') ? MOKU_MODEL_CACHE_NAME_V3 : MOKU_MODEL_CACHE_NAME;
  const cachedPrimary = await readCachedModel(primaryCache, modelUrl, onProgress);
  if (cachedPrimary) return cachedPrimary;

  try {
    const bytes = await downloadModelBytes(modelUrl, onProgress);
    await writeCachedModel(primaryCache, modelUrl, bytes);
    return bytes;
  } catch (primaryError) {
    if (modelUrl === MOKU_MODEL_URL_V3) throw primaryError;

    console.warn('Moku v4 model download failed, falling back to moku-v3', primaryError);
    const cachedV3 = await readCachedModel(MOKU_MODEL_CACHE_NAME_V3, MOKU_MODEL_URL_V3, onProgress);
    if (cachedV3) return cachedV3;
    const bytes = await downloadModelBytes(MOKU_MODEL_URL_V3, onProgress);
    await writeCachedModel(MOKU_MODEL_CACHE_NAME_V3, MOKU_MODEL_URL_V3, bytes);
    return bytes;
  }
}
