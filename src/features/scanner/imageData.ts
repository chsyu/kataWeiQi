/**
 * 影像載入輔助：URL / HTMLImageElement → ImageData（純 Canvas，無 OpenCV）。
 */

export async function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入棋盤影像'));
    img.src = url;
  });
}

export function imageElementToImageData(
  image: CanvasImageSource & { width: number; height: number },
  options?: { maxSide?: number },
): ImageData {
  const srcW = 'naturalWidth' in image && typeof image.naturalWidth === 'number' && image.naturalWidth > 0
    ? image.naturalWidth
    : image.width;
  const srcH = 'naturalHeight' in image && typeof image.naturalHeight === 'number' && image.naturalHeight > 0
    ? image.naturalHeight
    : image.height;
  if (!(srcW > 0) || !(srcH > 0)) {
    throw new Error('影像尺寸無效');
  }

  const maxSide = options?.maxSide ?? 1280;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('無法建立 Canvas 繪圖上下文');
  ctx.drawImage(image, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

export async function loadImageDataFromUrl(
  url: string,
  options?: { maxSide?: number },
): Promise<ImageData> {
  const img = await loadImageElement(url);
  return imageElementToImageData(img, options);
}

/** 亮度（ITU-R BT.601） */
export function luminanceAt(data: ImageData, x: number, y: number): number {
  const xi = Math.max(0, Math.min(data.width - 1, Math.round(x)));
  const yi = Math.max(0, Math.min(data.height - 1, Math.round(y)));
  const i = (yi * data.width + xi) * 4;
  const r = data.data[i] ?? 0;
  const g = data.data[i + 1] ?? 0;
  const b = data.data[i + 2] ?? 0;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function sampleDiskMedianLuminance(
  data: ImageData,
  cx: number,
  cy: number,
  radius: number,
): number {
  const values: number[] = [];
  const r = Math.max(1, Math.round(radius));
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(data.width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(data.height - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r2) continue;
      values.push(luminanceAt(data, x, y));
    }
  }
  if (values.length === 0) return luminanceAt(data, cx, cy);
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)]!;
}

export type AnnularLuminanceStats = {
  median: number;
  /** 偏暗像素佔比（相對木紋門檻） */
  darkFraction: number;
  /** 偏亮像素佔比 */
  brightFraction: number;
  sampleCount: number;
};

/**
 * 環形採樣：避開交叉點中心（譜字／標記常在正中），改讀棋子本體環帶。
 * 外框細線的 darkFraction 通常偏低，可與實心棋子區隔。
 */
export function sampleAnnularLuminanceStats(
  data: ImageData,
  cx: number,
  cy: number,
  radius: number,
  options?: { innerRatio?: number; darkBelow?: number; brightAbove?: number },
): AnnularLuminanceStats {
  const rOuter = Math.max(2, Math.round(radius));
  const innerRatio = options?.innerRatio ?? 0.38;
  const rInner = Math.max(1, Math.floor(rOuter * innerRatio));
  const rOuter2 = rOuter * rOuter;
  const rInner2 = rInner * rInner;
  const darkBelow = options?.darkBelow ?? 110;
  const brightAbove = options?.brightAbove ?? 190;

  const values: number[] = [];
  let dark = 0;
  let bright = 0;
  const x0 = Math.max(0, Math.floor(cx - rOuter));
  const x1 = Math.min(data.width - 1, Math.ceil(cx + rOuter));
  const y0 = Math.max(0, Math.floor(cy - rOuter));
  const y1 = Math.min(data.height - 1, Math.ceil(cy + rOuter));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > rOuter2 || d2 < rInner2) continue;
      const lum = luminanceAt(data, x, y);
      values.push(lum);
      if (lum <= darkBelow) dark += 1;
      if (lum >= brightAbove) bright += 1;
    }
  }

  if (values.length === 0) {
    const lum = sampleDiskMedianLuminance(data, cx, cy, radius);
    return {
      median: lum,
      darkFraction: lum <= darkBelow ? 1 : 0,
      brightFraction: lum >= brightAbove ? 1 : 0,
      sampleCount: 1,
    };
  }

  values.sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)]!;
  return {
    median,
    darkFraction: dark / values.length,
    brightFraction: bright / values.length,
    sampleCount: values.length,
  };
}
