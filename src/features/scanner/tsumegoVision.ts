/**
 * 通道 A：局部死活題純 Canvas 辨識（img2sgf 精神）。
 * 流程：找木紋／盤面 ROI → CCL 找近似圓形棋子 → 間距推網格 → 外框貼角。
 */

import { sampleDiskMedianLuminance } from './imageData';
import { buildPartialBoardFromStonePoints } from './partialGeometry';
import type {
  BoardVisionResult,
  PartialScanCorner,
  TsumegoVisionOptions,
} from './types';

interface StoneBlob {
  x: number;
  y: number;
  radius: number;
  color: 'black' | 'white';
  area: number;
}

export type BoardRoi = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

function buildGray(image: ImageData): Float32Array {
  const gray = new Float32Array(image.width * image.height);
  const { data } = image;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
  }
  return gray;
}

/** 木紋／米色棋盤遮罩（排除藍紫桌布／螢幕背景）。 */
function buildWoodMask(image: ImageData): Uint8Array {
  const { width, height, data } = image;
  const mask = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const warm = r >= 120 && g >= 90 && r - b >= 25 && g - b >= 10 && r >= g * 0.85;
    const notTooDark = r + g + b >= 220;
    const notPureWhite = r < 250 || g < 245 || b < 230;
    mask[p] = warm && notTooDark && notPureWhite ? 1 : 0;
  }
  return mask;
}

/**
 * 由木紋遮罩取最大連通區塊作為盤面 ROI（含些微外擴）。
 */
export function findBoardRoi(image: ImageData): BoardRoi | null {
  const { width, height } = image;
  const mask = buildWoodMask(image);
  const visited = new Uint8Array(width * height);
  let best: { cells: number[]; sumX: number; sumY: number } | null = null;

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || visited[start]) continue;
    const stack = [start];
    visited[start] = 1;
    const cells: number[] = [];
    let sumX = 0;
    let sumY = 0;
    while (stack.length) {
      const idx = stack.pop()!;
      cells.push(idx);
      const x = idx % width;
      const y = (idx / width) | 0;
      sumX += x;
      sumY += y;
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (visited[nIdx] || !mask[nIdx]) continue;
        visited[nIdx] = 1;
        stack.push(nIdx);
      }
    }
    if (!best || cells.length > best.cells.length) {
      best = { cells, sumX, sumY };
    }
  }

  // 至少佔畫面 ~2%，避免雜訊
  if (!best || best.cells.length < width * height * 0.02) return null;

  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (const idx of best.cells) {
    const x = idx % width;
    const y = (idx / width) | 0;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const padX = Math.round((x1 - x0) * 0.04);
  const padY = Math.round((y1 - y0) * 0.04);
  return {
    x0: Math.max(0, x0 - padX),
    y0: Math.max(0, y0 - padY),
    x1: Math.min(width - 1, x1 + padX),
    y1: Math.min(height - 1, y1 + padY),
  };
}

function roiMeanLuminance(gray: Float32Array, width: number, roi: BoardRoi): number {
  let sum = 0;
  let count = 0;
  for (let y = roi.y0; y <= roi.y1; y++) {
    for (let x = roi.x0; x <= roi.x1; x++) {
      sum += gray[y * width + x]!;
      count += 1;
    }
  }
  return count ? sum / count : 128;
}

function isCircularBlob(
  cells: number[],
  width: number,
): { cx: number; cy: number; radius: number; area: number; aspect: number; fill: number } | null {
  const area = cells.length;
  let sumX = 0;
  let sumY = 0;
  let minX = width;
  let maxX = 0;
  let minY = 1e9;
  let maxY = 0;
  for (const idx of cells) {
    const x = idx % width;
    const y = (idx / width) | 0;
    sumX += x;
    sumY += y;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
  const fill = area / Math.max(1, bw * bh);
  if (aspect > 1.65 || fill < 0.42) return null;
  return {
    cx: sumX / area,
    cy: sumY / area,
    radius: Math.sqrt(area / Math.PI),
    area,
    aspect,
    fill,
  };
}

/**
 * 在 ROI 內找近似圓形黑／白子（相對盤面亮度，非全圖均值）。
 */
export function findStoneBlobs(image: ImageData, roiHint?: BoardRoi | null): StoneBlob[] {
  const { width, height } = image;
  const gray = buildGray(image);
  const roi = roiHint ?? findBoardRoi(image) ?? {
    x0: 0,
    y0: 0,
    x1: width - 1,
    y1: height - 1,
  };
  const woodMean = roiMeanLuminance(gray, width, roi);
  // 相對盤面亮度：黑子明顯偏暗、白子明顯偏亮（螢幕題圖通常對比夠）
  const blackThresh = woodMean * 0.62;
  const whiteThresh = Math.min(245, woodMean * 1.18 + 12);

  const inRoi = (x: number, y: number) =>
    x >= roi.x0 && x <= roi.x1 && y >= roi.y0 && y <= roi.y1;

  const visited = new Uint8Array(width * height);
  const blobs: StoneBlob[] = [];

  const flood = (
    start: number,
    predicate: (v: number, x: number, y: number) => boolean,
  ): number[] | null => {
    if (visited[start]) return null;
    const sx = start % width;
    const sy = (start / width) | 0;
    if (!inRoi(sx, sy) || !predicate(gray[start]!, sx, sy)) return null;
    const stack = [start];
    visited[start] = 1;
    const cells: number[] = [];
    while (stack.length) {
      const idx = stack.pop()!;
      cells.push(idx);
      const x = idx % width;
      const y = (idx / width) | 0;
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        if (!inRoi(nx, ny)) continue;
        const nIdx = ny * width + nx;
        if (visited[nIdx]) continue;
        if (!predicate(gray[nIdx]!, nx, ny)) continue;
        visited[nIdx] = 1;
        stack.push(nIdx);
      }
    }
    return cells;
  };

  const roiArea = Math.max(1, (roi.x1 - roi.x0 + 1) * (roi.y1 - roi.y0 + 1));
  // 棋子約佔 ROI 的一小塊；螢幕題圖子偏小
  const minArea = Math.max(8, Math.round(roiArea / 12000));
  const maxArea = Math.round(roiArea / 25);

  // 黑子
  for (let y = roi.y0; y <= roi.y1; y++) {
    for (let x = roi.x0; x <= roi.x1; x++) {
      const cells = flood(y * width + x, (v) => v < blackThresh);
      if (!cells) continue;
      if (cells.length < minArea || cells.length > maxArea) continue;
      const shape = isCircularBlob(cells, width);
      if (!shape) continue;
      // 核心要比盤面均值暗很多
      const core = sampleDiskMedianLuminance(image, shape.cx, shape.cy, shape.radius * 0.5);
      if (!(core < woodMean - 35)) continue;
      blobs.push({
        x: shape.cx,
        y: shape.cy,
        radius: shape.radius,
        color: 'black',
        area: shape.area,
      });
    }
  }

  visited.fill(0);
  // 白子（螢幕白子常無明顯陰影，改以相對盤面偏亮＋圓形為主）
  for (let y = roi.y0; y <= roi.y1; y++) {
    for (let x = roi.x0; x <= roi.x1; x++) {
      const cells = flood(y * width + x, (v) => v > whiteThresh);
      if (!cells) continue;
      if (cells.length < minArea || cells.length > maxArea) continue;
      const shape = isCircularBlob(cells, width);
      if (!shape) continue;
      const core = sampleDiskMedianLuminance(image, shape.cx, shape.cy, shape.radius * 0.5);
      if (!(core > woodMean + 25)) continue;
      // 若有暗環更好，但非必要
      blobs.push({
        x: shape.cx,
        y: shape.cy,
        radius: shape.radius,
        color: 'white',
        area: shape.area,
      });
    }
  }

  // 以半徑共識過濾異常大／小斑
  if (blobs.length >= 3) {
    const radii = blobs.map((b) => b.radius).sort((a, b) => a - b);
    const medianR = radii[Math.floor(radii.length / 2)]!;
    const filtered = blobs.filter(
      (b) => b.radius >= medianR * 0.45 && b.radius <= medianR * 2.2,
    );
    if (filtered.length >= 2) {
      blobs.length = 0;
      blobs.push(...filtered);
    }
  }

  blobs.sort((a, b) => b.area - a.area);
  const kept: StoneBlob[] = [];
  for (const blob of blobs) {
    const clash = kept.some(
      (other) => Math.hypot(other.x - blob.x, other.y - blob.y) < (other.radius + blob.radius) * 0.55,
    );
    if (!clash) kept.push(blob);
  }
  return kept;
}

/**
 * 偵測影像邊緣是否存在連續高對比粗黑線（棋盤外框），推斷貼角。
 */
export function detectBorderCorner(
  image: ImageData,
  marginRatio = 0.12,
  roi?: BoardRoi | null,
): PartialScanCorner {
  const { width, height, data } = image;
  const x0 = roi?.x0 ?? 0;
  const y0 = roi?.y0 ?? 0;
  const x1 = roi?.x1 ?? width - 1;
  const y1 = roi?.y1 ?? height - 1;
  const bandW = Math.max(2, Math.round((x1 - x0 + 1) * marginRatio));
  const bandH = Math.max(2, Math.round((y1 - y0 + 1) * marginRatio));

  const edgeScore = (xs: number, xe: number, ys: number, ye: number) => {
    let dark = 0;
    let total = 0;
    for (let y = ys; y < ye; y++) {
      for (let x = xs; x < xe; x++) {
        const i = (y * width + x) * 4;
        const lum = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
        if (lum < 70) dark += 1;
        total += 1;
      }
    }
    return total ? dark / total : 0;
  };

  const top = edgeScore(x0, x1 + 1, y0, Math.min(y1 + 1, y0 + bandH));
  const bottom = edgeScore(x0, x1 + 1, Math.max(y0, y1 - bandH + 1), y1 + 1);
  const left = edgeScore(x0, Math.min(x1 + 1, x0 + bandW), y0, y1 + 1);
  const right = edgeScore(Math.max(x0, x1 - bandW + 1), x1 + 1, y0, y1 + 1);
  const thresh = 0.18;

  const hasTop = top >= thresh;
  const hasBottom = bottom >= thresh;
  const hasLeft = left >= thresh;
  const hasRight = right >= thresh;
  const count = [hasTop, hasBottom, hasLeft, hasRight].filter(Boolean).length;
  if (count < 2) return 'center';

  if (hasTop && hasRight && !hasBottom && !hasLeft) return 'TR';
  if (hasTop && hasLeft && !hasBottom && !hasRight) return 'TL';
  if (hasBottom && hasRight && !hasTop && !hasLeft) return 'BR';
  if (hasBottom && hasLeft && !hasTop && !hasRight) return 'BL';

  const scores: Array<{ corner: PartialScanCorner; score: number }> = [
    { corner: 'TL', score: top + left },
    { corner: 'TR', score: top + right },
    { corner: 'BL', score: bottom + left },
    { corner: 'BR', score: bottom + right },
  ];
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.corner ?? 'center';
}

/** ROI → 影像比例四角（局部失敗時至少對準盤面區塊，而非整張照片）。 */
export function cornersFromBoardRoi(
  roi: BoardRoi,
  imageWidth: number,
  imageHeight: number,
): import('../../utils/photoBoardCorners').CornerFractions | null {
  if (!(imageWidth > 0) || !(imageHeight > 0)) return null;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return [
    { x: clamp(roi.x0 / imageWidth), y: clamp(roi.y0 / imageHeight) },
    { x: clamp(roi.x1 / imageWidth), y: clamp(roi.y0 / imageHeight) },
    { x: clamp(roi.x1 / imageWidth), y: clamp(roi.y1 / imageHeight) },
    { x: clamp(roi.x0 / imageWidth), y: clamp(roi.y1 / imageHeight) },
  ];
}

/**
 * 從 ImageData 辨識局部死活題：先找子再推格。
 */
export function recognizeTsumegoFromImageData(
  image: ImageData,
  opts: TsumegoVisionOptions = {},
): BoardVisionResult {
  const roi = findBoardRoi(image);
  const blobs = findStoneBlobs(image, roi);
  const detectedCorner = opts.expectedCorner ?? detectBorderCorner(image, 0.12, roi);

  // 有找到子：用棋子間距推格（緊貼子群，必要時再 pad 到期望格數）
  if (blobs.length >= 2) {
    const result = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: opts.expectedBoardSize,
        detectedCorner,
        fitMode: 'stone-tight',
      },
    );
    if (result.stones.some(Boolean)) return result;
  }

  // 找不到子：若有木紋 ROI，至少把預覽框對準盤面（避免整張照片大外框）
  if (roi) {
    return {
      boardSize: opts.expectedBoardSize ?? 9,
      stones: Array.from({ length: (opts.expectedBoardSize ?? 9) ** 2 }, () => null),
      confidence: 0.05,
      method: 'tsumego-geometry',
      detectedCorner,
      corners: cornersFromBoardRoi(roi, image.width, image.height),
    };
  }

  // 無木紋也無子：給畫面中央約 55% 的框，避免整張照片大外框
  const inset = 0.225;
  return {
    boardSize: opts.expectedBoardSize ?? 9,
    stones: Array.from({ length: (opts.expectedBoardSize ?? 9) ** 2 }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    detectedCorner,
    corners: [
      { x: inset, y: inset },
      { x: 1 - inset, y: inset },
      { x: 1 - inset, y: 1 - inset },
      { x: inset, y: 1 - inset },
    ],
  };
}

export async function recognizeTsumegoFromImageUrl(
  url: string,
  opts: TsumegoVisionOptions = {},
): Promise<BoardVisionResult> {
  const { loadImageDataFromUrl } = await import('./imageData');
  const image = await loadImageDataFromUrl(url, { maxSide: 1280 });
  return recognizeTsumegoFromImageData(image, opts);
}
