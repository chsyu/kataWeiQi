/**
 * 通道 A：局部死活題純 Canvas 辨識（先找子再推格）。
 * 1) 區塊木紋 ROI  2) CCL 圓形棋子  3) 失敗則 ROI 交叉點採樣判子
 */

import { sampleDiskMedianLuminance } from './imageData';
import {
  cornersFromBoardRoi,
  findBoardRoi,
  type BoardRoi,
} from './boardRoi';
import { buildPartialBoardFromStonePoints } from './partialGeometry';
import { sampleStonesOnRoiGrid } from './roiGridSample';
import type {
  BoardVisionResult,
  PartialScanCorner,
  TsumegoVisionOptions,
} from './types';

export type { BoardRoi } from './boardRoi';
export { findBoardRoi, cornersFromBoardRoi } from './boardRoi';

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

function roiMeanLuminance(gray: Float32Array, width: number, roi: BoardRoi): number {
  let sum = 0;
  let count = 0;
  for (let y = roi.y0; y <= roi.y1; y += 2) {
    for (let x = roi.x0; x <= roi.x1; x += 2) {
      sum += gray[y * width + x]!;
      count += 1;
    }
  }
  return count ? sum / count : 128;
}

function isCircularBlob(
  cells: number[],
  width: number,
): { cx: number; cy: number; radius: number; area: number } | null {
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
  if (aspect > 1.7 || fill < 0.38) return null;
  return {
    cx: sumX / area,
    cy: sumY / area,
    radius: Math.sqrt(area / Math.PI),
    area,
  };
}

/**
 * 在 ROI 內找近似圓形黑／白子。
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
  // 螢幕題圖對比偏弱：黑／白相對木紋門檻略放寬
  const blackThresh = woodMean * 0.72;
  const whiteThresh = Math.min(248, woodMean * 1.1 + 8);

  const inRoi = (x: number, y: number) =>
    x >= roi.x0 && x <= roi.x1 && y >= roi.y0 && y <= roi.y1;

  const visited = new Uint8Array(width * height);
  const blobs: StoneBlob[] = [];

  const flood = (
    start: number,
    predicate: (v: number) => boolean,
  ): number[] | null => {
    if (visited[start]) return null;
    const sx = start % width;
    const sy = (start / width) | 0;
    if (!inRoi(sx, sy) || !predicate(gray[start]!)) return null;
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
        if (visited[nIdx] || !predicate(gray[nIdx]!)) continue;
        visited[nIdx] = 1;
        stack.push(nIdx);
      }
    }
    return cells;
  };

  const roiArea = Math.max(1, (roi.x1 - roi.x0 + 1) * (roi.y1 - roi.y0 + 1));
  const minArea = Math.max(6, Math.round(roiArea / 14000));
  const maxArea = Math.round(roiArea / 18);

  for (let y = roi.y0; y <= roi.y1; y++) {
    for (let x = roi.x0; x <= roi.x1; x++) {
      const cells = flood(y * width + x, (v) => v < blackThresh);
      if (!cells || cells.length < minArea || cells.length > maxArea) continue;
      const shape = isCircularBlob(cells, width);
      if (!shape) continue;
      const core = sampleDiskMedianLuminance(image, shape.cx, shape.cy, shape.radius * 0.5);
      if (!(core < woodMean - 20)) continue;
      blobs.push({ x: shape.cx, y: shape.cy, radius: shape.radius, color: 'black', area: shape.area });
    }
  }

  visited.fill(0);
  for (let y = roi.y0; y <= roi.y1; y++) {
    for (let x = roi.x0; x <= roi.x1; x++) {
      const cells = flood(y * width + x, (v) => v > whiteThresh);
      if (!cells || cells.length < minArea || cells.length > maxArea) continue;
      const shape = isCircularBlob(cells, width);
      if (!shape) continue;
      const core = sampleDiskMedianLuminance(image, shape.cx, shape.cy, shape.radius * 0.5);
      if (!(core > woodMean + 12)) continue;
      blobs.push({ x: shape.cx, y: shape.cy, radius: shape.radius, color: 'white', area: shape.area });
    }
  }

  if (blobs.length >= 3) {
    const radii = blobs.map((b) => b.radius).sort((a, b) => a - b);
    const medianR = radii[Math.floor(radii.length / 2)]!;
    const filtered = blobs.filter((b) => b.radius >= medianR * 0.4 && b.radius <= medianR * 2.4);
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
  const thresh = 0.16;

  const hasTop = top >= thresh;
  const hasBottom = bottom >= thresh;
  const hasLeft = left >= thresh;
  const hasRight = right >= thresh;
  if ([hasTop, hasBottom, hasLeft, hasRight].filter(Boolean).length < 2) return 'center';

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

/**
 * 從 ImageData 辨識局部死活題：先找子再推格；CCL 不足時改 ROI 網格採樣。
 */
export function recognizeTsumegoFromImageData(
  image: ImageData,
  opts: TsumegoVisionOptions = {},
): BoardVisionResult {
  const expected = opts.expectedBoardSize ?? 9;
  const roi = findBoardRoi(image);
  const detectedCorner = opts.expectedCorner ?? detectBorderCorner(image, 0.12, roi);

  // A) CCL 找子 → 間距推格
  const blobs = findStoneBlobs(image, roi);
  if (blobs.length >= 2) {
    const result = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: expected,
        detectedCorner,
        fitMode: 'stone-tight',
      },
    );
    // 只要對到 ≥2 子就採用；信心門檻過高會讓螢幕題圖整批失敗
    if (result.stones.filter(Boolean).length >= 2) {
      return result;
    }
  }

  // B) 有 ROI：在盤面矩形上鋪格採樣判子（螢幕題圖主備援）
  // 先試期望格數；失敗再試鄰近奇數格（避免 9 路期望蓋在 19 路盤上採不到）
  if (roi) {
    const trySizes = Array.from(
      new Set(
        [expected, 7, 9, 11, 13, 15, 19].filter(
          (n) => n >= 5 && n <= 19 && n % 2 === 1,
        ),
      ),
    );
    for (const trySize of trySizes) {
      const sampled = sampleStonesOnRoiGrid(image, roi, trySize, detectedCorner);
      if (sampled.stones.filter(Boolean).length < 2) continue;

      const points: Array<{ x: number; y: number; color: 'black' | 'white' }> = [];
      for (let i = 0; i < sampled.stones.length; i++) {
        const stone = sampled.stones[i];
        if (!stone || !sampled.intersections?.[i]) continue;
        points.push({
          x: sampled.intersections[i]!.x,
          y: sampled.intersections[i]!.y,
          color: stone,
        });
      }
      if (points.length >= 2) {
        const refined = buildPartialBoardFromStonePoints(points, {
          imageWidth: image.width,
          imageHeight: image.height,
          expectedBoardSize: expected,
          detectedCorner,
          fitMode: 'stone-tight',
        });
        if (refined.stones.filter(Boolean).length >= 2) {
          return { ...refined, confidence: Math.max(refined.confidence, sampled.confidence) };
        }
      }
      return sampled;
    }

    return {
      boardSize: expected,
      stones: Array.from({ length: expected * expected }, () => null),
      confidence: 0.08,
      method: 'tsumego-geometry',
      detectedCorner,
      corners: cornersFromBoardRoi(roi, image.width, image.height),
    };
  }

  // C) 無 ROI：不要亂畫整圖大框；回傳空結果讓 UI 提示重拍
  return {
    boardSize: expected,
    stones: Array.from({ length: expected * expected }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    detectedCorner,
    corners: null,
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
