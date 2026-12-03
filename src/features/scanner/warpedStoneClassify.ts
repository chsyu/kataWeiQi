/**
 * 扭曲灰階棋盤上的交叉點分類：局部相對亮度 + 3-cluster k-means。
 * 可選 hint 錨定質心（使用者校正點）。
 */

import type { PhotoBoardStone } from '../../utils/photoBoard';
import type { WarpCorners, WarpedImage } from './perspectiveWarp';

export type CalibrationHint = {
  x: number;
  y: number;
  color: 'black' | 'white' | 'empty';
};

function sampleDisc(
  data: Float32Array,
  cx: number,
  cy: number,
  radius: number,
  width: number,
  height: number,
): number {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.ceil(cx - radius));
  const x1 = Math.min(width - 1, Math.floor(cx + radius));
  const y0 = Math.max(0, Math.ceil(cy - radius));
  const y1 = Math.min(height - 1, Math.floor(cy + radius));
  let sum = 0;
  let count = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
        sum += data[y * width + x] ?? 0;
        count += 1;
      }
    }
  }
  return count > 0 ? sum / count : 0;
}

function sampleVariance(
  data: Float32Array,
  cx: number,
  cy: number,
  radius: number,
  width: number,
  height: number,
): number {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.ceil(cx - radius));
  const x1 = Math.min(width - 1, Math.floor(cx + radius));
  const y0 = Math.max(0, Math.ceil(cy - radius));
  const y1 = Math.min(height - 1, Math.floor(cy + radius));
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
        const v = data[y * width + x] ?? 0;
        sum += v;
        sumSq += v * v;
        count += 1;
      }
    }
  }
  if (count < 2) return 0;
  const mean = sum / count;
  return Math.sqrt(Math.max(0, sumSq / count - mean * mean));
}

/** 1-D k-means（3 群），回傳由低到高質心。 */
export function kmeans3(values: number[], maxIter = 20): [number, number, number] {
  if (values.length < 3) return [0, 0, 0];
  const sorted = [...values].sort((a, b) => a - b);
  let c0 = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  let c1 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
  let c2 = sorted[Math.floor(sorted.length * 0.9)] ?? 0;

  for (let iter = 0; iter < maxIter; iter++) {
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let n0 = 0;
    let n1 = 0;
    let n2 = 0;
    for (const v of values) {
      const d0 = Math.abs(v - c0);
      const d1 = Math.abs(v - c1);
      const d2 = Math.abs(v - c2);
      if (d0 <= d1 && d0 <= d2) {
        s0 += v;
        n0 += 1;
      } else if (d1 <= d2) {
        s1 += v;
        n1 += 1;
      } else {
        s2 += v;
        n2 += 1;
      }
    }
    const newC0 = n0 > 0 ? s0 / n0 : c0;
    const newC1 = n1 > 0 ? s1 / n1 : c1;
    const newC2 = n2 > 0 ? s2 / n2 : c2;
    if (Math.abs(newC0 - c0) + Math.abs(newC1 - c1) + Math.abs(newC2 - c2) < 0.5) break;
    c0 = newC0;
    c1 = newC1;
    c2 = newC2;
  }
  const cs = [c0, c1, c2].sort((a, b) => a - b);
  return [cs[0]!, cs[1]!, cs[2]!];
}

function toGrayFloat(warped: WarpedImage): Float32Array {
  const { data, width, height } = warped;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    gray[i] = 0.299 * (data[o] ?? 0) + 0.587 * (data[o + 1] ?? 0) + 0.114 * (data[o + 2] ?? 0);
  }
  return gray;
}

function sampleGrid(
  gray: Float32Array,
  width: number,
  height: number,
  boardSize: number,
  gridCorners?: WarpCorners,
) {
  let cellSize: number;
  if (gridCorners) {
    const [tl, tr, , bl] = gridCorners;
    const gridW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
    const gridH = Math.hypot(bl.x - tl.x, bl.y - tl.y);
    cellSize = (gridW + gridH) / (2 * Math.max(1, boardSize - 1));
  } else {
    cellSize = (width - 1) / Math.max(1, boardSize - 1);
  }
  const discRadius = cellSize * 0.35;
  const N = boardSize * boardSize;
  const brightness = new Float32Array(N);
  const variances = new Float32Array(N);

  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      let cx: number;
      let cy: number;
      if (gridCorners) {
        const u = col / Math.max(1, boardSize - 1);
        const v = row / Math.max(1, boardSize - 1);
        const [tl, tr, br, bl] = gridCorners;
        cx =
          (1 - u) * (1 - v) * tl.x
          + u * (1 - v) * tr.x
          + u * v * br.x
          + (1 - u) * v * bl.x;
        cy =
          (1 - u) * (1 - v) * tl.y
          + u * (1 - v) * tr.y
          + u * v * br.y
          + (1 - u) * v * bl.y;
      } else {
        cx = col * cellSize;
        cy = row * cellSize;
      }
      const idx = row * boardSize + col;
      brightness[idx] = sampleDisc(gray, cx, cy, discRadius, width, height);
      variances[idx] = sampleVariance(gray, cx, cy, discRadius, width, height);
    }
  }

  const RING = 3;
  const relative = new Float32Array(N);
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const neighbors: number[] = [];
      for (let dr = -RING; dr <= RING; dr++) {
        for (let dc = -RING; dc <= RING; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
            neighbors.push(brightness[nr * boardSize + nc]!);
          }
        }
      }
      neighbors.sort((a, b) => a - b);
      const localMedian = neighbors[Math.floor(neighbors.length / 2)] ?? 0;
      relative[row * boardSize + col] = brightness[row * boardSize + col]! - localMedian;
    }
  }

  return { brightness, relative, variances };
}

function stonesFromDetected(
  boardSize: number,
  detected: Array<{ x: number; y: number; color: 'black' | 'white' }>,
): PhotoBoardStone[] {
  const stones: PhotoBoardStone[] = Array.from({ length: boardSize * boardSize }, () => null);
  for (const s of detected) {
    if (s.x < 0 || s.y < 0 || s.x >= boardSize || s.y >= boardSize) continue;
    stones[s.y * boardSize + s.x] = s.color;
  }
  return stones;
}

/**
 * 在拉正灰階圖上分類交叉點。
 */
export function classifyWarpedIntersections(
  warped: WarpedImage,
  boardSize: number,
  options: { gridCorners?: WarpCorners } = {},
): PhotoBoardStone[] {
  const gray = toGrayFloat(warped);
  const { relative, variances } = sampleGrid(
    gray,
    warped.width,
    warped.height,
    boardSize,
    options.gridCorners,
  );
  const relValues = Array.from(relative);
  const [blackC, boardC, whiteC] = kmeans3(relValues);
  const blackBoundary = (blackC + boardC) / 2;
  const whiteBoundary = (boardC + whiteC) / 2;
  const totalSpread = whiteC - blackC;
  const MIN_SPREAD = 5;
  const hasBlack = totalSpread > MIN_SPREAD && boardC - blackC > totalSpread * 0.15;
  const hasWhite = totalSpread > MIN_SPREAD && whiteC - boardC > totalSpread * 0.15;
  const sortedVar = Array.from(variances).sort((a, b) => a - b);
  const medianVar = sortedVar[Math.floor(sortedVar.length / 2)] ?? 0;

  const detected: Array<{ x: number; y: number; color: 'black' | 'white' }> = [];
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const idx = row * boardSize + col;
      const r = relative[idx]!;
      const highVar = variances[idx]! > medianVar * 3;
      const isEdge = row === 0 || row === boardSize - 1 || col === 0 || col === boardSize - 1;
      const margin = isEdge ? totalSpread * 0.1 : 0;

      if (hasBlack && r < blackBoundary - margin) {
        if (!highVar || r < blackC * 0.5) detected.push({ x: col, y: row, color: 'black' });
      } else if (hasWhite && r > whiteBoundary + margin) {
        if (!highVar || r > whiteC * 0.5) detected.push({ x: col, y: row, color: 'white' });
      }
    }
  }
  return stonesFromDetected(boardSize, detected);
}

/**
 * 以使用者 hint 錨定質心後再分類。
 */
export function classifyWarpedWithHints(
  warped: WarpedImage,
  boardSize: number,
  hints: CalibrationHint[],
  gridCorners?: WarpCorners,
): PhotoBoardStone[] {
  const gray = toGrayFloat(warped);
  const { relative, variances } = sampleGrid(gray, warped.width, warped.height, boardSize, gridCorners);
  const hintMap = new Map<string, CalibrationHint>();
  const blackVals: number[] = [];
  const whiteVals: number[] = [];
  const emptyVals: number[] = [];

  for (const h of hints) {
    hintMap.set(`${h.x},${h.y}`, h);
    const idx = h.y * boardSize + h.x;
    const v = relative[idx] ?? 0;
    if (h.color === 'black') blackVals.push(v);
    else if (h.color === 'white') whiteVals.push(v);
    else emptyVals.push(v);
  }

  const relValues = Array.from(relative);
  const [kmBlack, kmBoard, kmWhite] = kmeans3(relValues);
  const blackC =
    blackVals.length > 0 ? blackVals.reduce((a, b) => a + b, 0) / blackVals.length : kmBlack;
  const boardC =
    emptyVals.length > 0 ? emptyVals.reduce((a, b) => a + b, 0) / emptyVals.length : kmBoard;
  const whiteC =
    whiteVals.length > 0 ? whiteVals.reduce((a, b) => a + b, 0) / whiteVals.length : kmWhite;

  const blackBoundary = (blackC + boardC) / 2;
  const whiteBoundary = (boardC + whiteC) / 2;
  const sortedVar = Array.from(variances).sort((a, b) => a - b);
  const medianVar = sortedVar[Math.floor(sortedVar.length / 2)] ?? 0;
  const totalSpread = whiteC - blackC;
  const hasBlack = totalSpread > 2 && boardC - blackC > totalSpread * 0.1;
  const hasWhite = totalSpread > 2 && whiteC - boardC > totalSpread * 0.1;

  const detected: Array<{ x: number; y: number; color: 'black' | 'white' }> = [];
  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const hint = hintMap.get(`${col},${row}`);
      if (hint) {
        if (hint.color !== 'empty') detected.push({ x: col, y: row, color: hint.color });
        continue;
      }
      const idx = row * boardSize + col;
      const r = relative[idx]!;
      const highVar = variances[idx]! > medianVar * 3;
      if (hasBlack && r < blackBoundary) {
        if (!highVar || r < blackC * 0.5) detected.push({ x: col, y: row, color: 'black' });
      } else if (hasWhite && r > whiteBoundary) {
        if (!highVar || r > whiteC * 0.5) detected.push({ x: col, y: row, color: 'white' });
      }
    }
  }
  return stonesFromDetected(boardSize, detected);
}
