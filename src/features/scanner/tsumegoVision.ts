/**
 * 通道 A：局部死活題純 Canvas 辨識。
 * 策略參考 img2sgf：先找棋子圓形 → 間距直方圖反推網格 → 外框粗線判斷貼角。
 */

import {
  assignStonesToGrid,
  inferGridFromStoneCenters,
  type Point2D,
} from './gridFit';
import { sampleDiskMedianLuminance } from './imageData';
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

function buildGray(image: ImageData): Float32Array {
  const gray = new Float32Array(image.width * image.height);
  const { data } = image;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
  }
  return gray;
}

/** 簡易全域閾值（Otsu 近似：以均值±偏斜切）。 */
function adaptiveThresholdMean(gray: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i]!;
  return sum / Math.max(1, gray.length);
}

/**
 * 連通元件標註：找出暗斑（黑子）與亮斑（白子候選）。
 * 白子以「高亮度＋周圍有暗環」過濾。
 */
function findStoneBlobs(image: ImageData): StoneBlob[] {
  const { width, height } = image;
  const gray = buildGray(image);
  const mean = adaptiveThresholdMean(gray);
  const blackThresh = mean * 0.55;
  const whiteThresh = mean * 1.25;

  const visited = new Uint8Array(width * height);
  const blobs: StoneBlob[] = [];

  const flood = (
    start: number,
    predicate: (v: number) => boolean,
  ): { cells: number[]; sumX: number; sumY: number } | null => {
    if (visited[start]) return null;
    if (!predicate(gray[start]!)) return null;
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
        if (visited[nIdx]) continue;
        if (!predicate(gray[nIdx]!)) continue;
        visited[nIdx] = 1;
        stack.push(nIdx);
      }
    }
    return { cells, sumX, sumY };
  };

  const minArea = Math.max(12, Math.round((width * height) / 8000));
  const maxArea = Math.round((width * height) / 40);

  // 黑子：低亮度連通區
  for (let i = 0; i < gray.length; i++) {
    const region = flood(i, (v) => v < blackThresh);
    if (!region) continue;
    const area = region.cells.length;
    if (area < minArea || area > maxArea) continue;
    const cx = region.sumX / area;
    const cy = region.sumY / area;
    const radius = Math.sqrt(area / Math.PI);
    // 近似圓形：邊界盒接近正方形
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    for (const idx of region.cells) {
      const x = idx % width;
      const y = (idx / width) | 0;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
    if (aspect > 1.55) continue;
    const fill = area / Math.max(1, bw * bh);
    if (fill < 0.45) continue;
    blobs.push({ x: cx, y: cy, radius, color: 'black', area });
  }

  // 重跑 visited 給白子（避免被黑子標記佔用）
  visited.fill(0);
  for (let i = 0; i < gray.length; i++) {
    const region = flood(i, (v) => v > whiteThresh);
    if (!region) continue;
    const area = region.cells.length;
    if (area < minArea || area > maxArea) continue;
    const cx = region.sumX / area;
    const cy = region.sumY / area;
    const radius = Math.sqrt(area / Math.PI);
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    for (const idx of region.cells) {
      const x = idx % width;
      const y = (idx / width) | 0;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
    if (aspect > 1.55) continue;
    const fill = area / Math.max(1, bw * bh);
    if (fill < 0.4) continue;

    // 白子需有偏暗邊緣（陰影／描邊）
    const ring = sampleRingMean(gray, width, height, cx, cy, radius * 1.15, radius * 1.55);
    const core = sampleDiskMedianLuminance(image, cx, cy, radius * 0.55);
    if (!(core - ring > 18)) continue;

    blobs.push({ x: cx, y: cy, radius, color: 'white', area });
  }

  // 去除重疊：保留面積較大者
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

function sampleRingMean(
  gray: Float32Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
): number {
  let sum = 0;
  let count = 0;
  const r0 = Math.max(1, rInner);
  const r1 = Math.max(r0 + 1, rOuter);
  const r0sq = r0 * r0;
  const r1sq = r1 * r1;
  const x0 = Math.max(0, Math.floor(cx - r1));
  const x1 = Math.min(width - 1, Math.ceil(cx + r1));
  const y0 = Math.max(0, Math.floor(cy - r1));
  const y1 = Math.min(height - 1, Math.ceil(cy + r1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 < r0sq || d2 > r1sq) continue;
      sum += gray[y * width + x]!;
      count += 1;
    }
  }
  return count ? sum / count : 0;
}

/**
 * 偵測影像邊緣是否有連續高對比粗線（棋盤外框），推斷貼角。
 */
export function detectBorderCorner(
  image: ImageData,
  marginRatio = 0.12,
): PartialScanCorner {
  const { width, height, data } = image;
  const bandW = Math.max(2, Math.round(width * marginRatio));
  const bandH = Math.max(2, Math.round(height * marginRatio));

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

  const top = edgeScore(0, width, 0, bandH);
  const bottom = edgeScore(0, width, height - bandH, height);
  const left = edgeScore(0, bandW, 0, height);
  const right = edgeScore(width - bandW, width, 0, height);
  const thresh = 0.18;

  const hasTop = top >= thresh;
  const hasBottom = bottom >= thresh;
  const hasLeft = left >= thresh;
  const hasRight = right >= thresh;
  const count = [hasTop, hasBottom, hasLeft, hasRight].filter(Boolean).length;
  if (count < 2) return 'center';

  // 例如上方與右側有粗線 → 對齊第 1 路與第 19 路 → 右上角題
  if (hasTop && hasRight && !hasBottom && !hasLeft) return 'TR';
  if (hasTop && hasLeft && !hasBottom && !hasRight) return 'TL';
  if (hasBottom && hasRight && !hasTop && !hasLeft) return 'BR';
  if (hasBottom && hasLeft && !hasTop && !hasRight) return 'BL';

  // 三邊／四邊：依最強兩邊
  const scores: Array<{ corner: PartialScanCorner; score: number }> = [
    { corner: 'TL', score: top + left },
    { corner: 'TR', score: top + right },
    { corner: 'BL', score: bottom + left },
    { corner: 'BR', score: bottom + right },
  ];
  scores.sort((a, b) => b.score - a.score);
  return scores[0]?.corner ?? 'center';
}

function oddBoardSizeNear(n: number): number {
  const clamped = Math.max(5, Math.min(19, Math.round(n)));
  return clamped % 2 === 0 ? clamped + 1 : clamped;
}

/**
 * 從 ImageData 辨識局部死活題盤面。
 */
export function recognizeTsumegoFromImageData(
  image: ImageData,
  opts: TsumegoVisionOptions = {},
): BoardVisionResult {
  const blobs = findStoneBlobs(image);
  if (blobs.length < 2) {
    return {
      boardSize: opts.expectedBoardSize ?? 9,
      stones: Array.from({ length: (opts.expectedBoardSize ?? 9) ** 2 }, () => null),
      confidence: 0,
      method: 'tsumego-geometry',
      detectedCorner: opts.expectedCorner ?? detectBorderCorner(image),
    };
  }

  const centers: Point2D[] = blobs.map((b) => ({ x: b.x, y: b.y }));
  const grid = inferGridFromStoneCenters(centers, {
    boardSize: opts.expectedBoardSize,
    minPitch: Math.max(4, Math.min(image.width, image.height) / 40),
  });

  if (!grid) {
    return {
      boardSize: opts.expectedBoardSize ?? 9,
      stones: Array.from({ length: (opts.expectedBoardSize ?? 9) ** 2 }, () => null),
      confidence: 0.1,
      method: 'tsumego-geometry',
      detectedCorner: opts.expectedCorner ?? detectBorderCorner(image),
    };
  }

  const boardSize = opts.expectedBoardSize
    ? oddBoardSizeNear(opts.expectedBoardSize)
    : oddBoardSizeNear(grid.boardSize);

  // 將網格擴成完整 boardSize：以棋子包圍盒為中心外推
  const minGx = Math.min(
    ...blobs.map((b) => Math.round((b.x - grid.originX) / grid.pitchX)),
  );
  const maxGx = Math.max(
    ...blobs.map((b) => Math.round((b.x - grid.originX) / grid.pitchX)),
  );
  const minGy = Math.min(
    ...blobs.map((b) => Math.round((b.y - grid.originY) / grid.pitchY)),
  );
  const maxGy = Math.max(
    ...blobs.map((b) => Math.round((b.y - grid.originY) / grid.pitchY)),
  );
  const spanX = maxGx - minGx;
  const spanY = maxGy - minGy;
  const padX = Math.max(0, boardSize - 1 - spanX);
  const padY = Math.max(0, boardSize - 1 - spanY);
  const startGx = minGx - Math.floor(padX / 2);
  const startGy = minGy - Math.floor(padY / 2);
  const originX = grid.originX + startGx * grid.pitchX;
  const originY = grid.originY + startGy * grid.pitchY;

  const colored = blobs.map((b) => ({ x: b.x, y: b.y, color: b.color }));
  const stones = assignStonesToGrid(
    colored,
    originX,
    originY,
    grid.pitchX,
    grid.pitchY,
    boardSize,
  );

  const intersections: Point2D[] = [];
  for (let gy = 0; gy < boardSize; gy++) {
    for (let gx = 0; gx < boardSize; gx++) {
      intersections.push({
        x: originX + gx * grid.pitchX,
        y: originY + gy * grid.pitchY,
      });
    }
  }

  const filled = stones.filter(Boolean).length;
  const confidence = Math.min(1, 0.35 + filled / Math.max(3, blobs.length) * 0.5 + Math.min(blobs.length, 12) * 0.03);
  const detectedCorner = opts.expectedCorner ?? detectBorderCorner(image);

  return {
    boardSize,
    stones,
    intersections,
    confidence,
    method: 'tsumego-geometry',
    detectedCorner,
  };
}

export async function recognizeTsumegoFromImageUrl(
  url: string,
  opts: TsumegoVisionOptions = {},
): Promise<BoardVisionResult> {
  const { loadImageDataFromUrl } = await import('./imageData');
  const image = await loadImageDataFromUrl(url, { maxSide: 1024 });
  return recognizeTsumegoFromImageData(image, opts);
}
