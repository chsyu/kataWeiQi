import type { BoardSize } from '../types';
import type { PhotoBoardStone } from './photoBoard';
import { areCornersUsable, type CornerFraction, type CornerFractions } from './photoBoardCorners';

export const MOKU_INPUT_SIZE = 640;
export const MOKU_CLASS_BLACK = 0;
export const MOKU_CLASS_WHITE = 1;
export const MOKU_CLASS_CORNER = 2;

export type MokuDetectionPoint = {
  x: number;
  y: number;
  score: number;
};

export type MokuDecodedDetections = {
  blackStones: MokuDetectionPoint[];
  whiteStones: MokuDetectionPoint[];
  corners: MokuDetectionPoint[];
};

export type MokuPostprocessOptions = {
  stoneThreshold?: number;
  cornerThreshold?: number;
  /** 若提供手動角點，將優先使用這些角點做透視反投影，不重新估計角點。 */
  overrideCorners?: CornerFractions | null;
};

export type MokuBoardRecognitionResult = {
  stones: PhotoBoardStone[];
  black: number;
  white: number;
  total: number;
  corners: CornerFractions | null;
  detectedCornerCount: number;
};

export const sigmoid = (value: number): number => 1 / (1 + Math.exp(-value));

/**
 * 依據靈敏度（0–100）換算 Moku 的棋子與角點信心門檻。
 * 數值越高，門檻越低（找出更多候選棋子）；數值越低，門檻越高（減少誤判）。
 */
export function getMokuThresholdsForSensitivity(sensitivity: number): {
  stoneThreshold: number;
  cornerThreshold: number;
} {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(sensitivity) ? sensitivity : 50));
  const normalized = (clamped - 50) / 50; // -1..1
  return {
    stoneThreshold: Math.max(0.15, Math.min(0.85, 0.45 - normalized * 0.2)),
    cornerThreshold: Math.max(0.15, Math.min(0.8, 0.35 - normalized * 0.12)),
  };
}

function deduplicatePoints(points: MokuDetectionPoint[], minDist: number): MokuDetectionPoint[] {
  const sorted = [...points].sort((a, b) => b.score - a.score);
  const kept: MokuDetectionPoint[] = [];
  const minDistSq = minDist * minDist;
  for (const pt of sorted) {
    const duplicate = kept.some((other) => {
      const dx = pt.x - other.x;
      const dy = pt.y - other.y;
      return dx * dx + dy * dy < minDistSq;
    });
    if (!duplicate) kept.push(pt);
  }
  return kept;
}

/**
 * 解析 RT-DETR 輸出的 logits ([N*3]) 與 pred_boxes ([N*4], cxcywh) 為正規化座標點。
 */
export function decodeMokuDetections(
  logits: ArrayLike<number>,
  predBoxes: ArrayLike<number>,
  options: { stoneThreshold?: number; cornerThreshold?: number } = {}
): MokuDecodedDetections {
  const stoneThreshold = options.stoneThreshold ?? 0.45;
  const cornerThreshold = options.cornerThreshold ?? 0.35;
  const numQueries = Math.min(Math.floor(logits.length / 3), Math.floor(predBoxes.length / 4));

  const blackStones: MokuDetectionPoint[] = [];
  const whiteStones: MokuDetectionPoint[] = [];
  const rawCorners: MokuDetectionPoint[] = [];

  for (let i = 0; i < numQueries; i++) {
    const s0 = sigmoid(logits[i * 3] ?? -100);
    const s1 = sigmoid(logits[i * 3 + 1] ?? -100);
    const s2 = sigmoid(logits[i * 3 + 2] ?? -100);

    let bestClass = MOKU_CLASS_BLACK;
    let bestScore = s0;
    if (s1 > bestScore) {
      bestClass = MOKU_CLASS_WHITE;
      bestScore = s1;
    }
    if (s2 > bestScore) {
      bestClass = MOKU_CLASS_CORNER;
      bestScore = s2;
    }

    const cx = predBoxes[i * 4] ?? 0;
    const cy = predBoxes[i * 4 + 1] ?? 0;

    if (bestClass === MOKU_CLASS_CORNER) {
      if (bestScore >= cornerThreshold) {
        rawCorners.push({ x: cx, y: cy, score: bestScore });
      }
    } else if (bestScore >= stoneThreshold) {
      const point: MokuDetectionPoint = { x: cx, y: cy, score: bestScore };
      if (bestClass === MOKU_CLASS_BLACK) blackStones.push(point);
      else whiteStones.push(point);
    }
  }

  return {
    blackStones,
    whiteStones,
    corners: deduplicatePoints(rawCorners, 0.04),
  };
}

/**
 * 當只偵測到 3 個棋盤角點時，以平行四邊形幾何關係補齊第 4 個角點。
 */
function completeFourthCorner(pts: readonly [CornerFraction, CornerFraction, CornerFraction]): CornerFraction {
  const [a, b, c] = pts;
  const dAB = Math.hypot(a.x - b.x, a.y - b.y);
  const dBC = Math.hypot(b.x - c.x, b.y - c.y);
  const dCA = Math.hypot(c.x - a.x, c.y - a.y);

  // 最長邊視為對角線，另一點為對角頂點
  if (dAB >= dBC && dAB >= dCA) {
    return { x: a.x + b.x - c.x, y: a.y + b.y - c.y };
  }
  if (dBC >= dAB && dBC >= dCA) {
    return { x: b.x + c.x - a.x, y: b.y + c.y - a.y };
  }
  return { x: c.x + a.x - b.x, y: c.y + a.y - b.y };
}

/**
 * 將偵測到的角點排序為 [左上, 右上, 右下, 左下]；若僅偵測到 3 個角點會嘗試幾何補齊。
 */
export function orderBoardCorners(corners: readonly MokuDetectionPoint[]): CornerFractions | null {
  if (corners.length < 3) return null;

  let quad: CornerFraction[];
  if (corners.length >= 4) {
    quad = corners.slice(0, 4).map((pt) => ({ x: pt.x, y: pt.y }));
  } else {
    const three: [CornerFraction, CornerFraction, CornerFraction] = [
      { x: corners[0]!.x, y: corners[0]!.y },
      { x: corners[1]!.x, y: corners[1]!.y },
      { x: corners[2]!.x, y: corners[2]!.y },
    ];
    quad = [...three, completeFourthCorner(three)];
  }

  // 依 y 分成上下兩組，再依 x 排序
  const byY = [...quad].sort((a, b) => a.y - b.y);
  const top = byY.slice(0, 2).sort((a, b) => a.x - b.x);
  const bottom = byY.slice(2, 4).sort((a, b) => b.x - a.x);
  const ordered: CornerFractions = [top[0]!, top[1]!, bottom[0]!, bottom[1]!];

  return areCornersUsable(ordered) ? ordered : null;
}

/**
 * 建立由「影像四邊形座標」反投影回「標準棋盤 [0, 1] x [0, 1]」的單應性映射函式。
 * 先求單位正方形 -> 四邊形的 3x3 矩陣 M，再以伴隨矩陣（Adjugate）求其反投影。
 */
export function createQuadToUnitSquareMap(
  corners: CornerFractions
): (x: number, y: number) => { u: number; v: number } {
  const [p0, p1, p2, p3] = corners;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;

  let a: number;
  let b: number;
  let d: number;
  let e: number;
  let g: number;
  let h: number;
  const denom = dx1 * dy2 - dx2 * dy1;
  if ((Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) || Math.abs(denom) < 1e-9) {
    g = 0;
    h = 0;
    a = p1.x - p0.x;
    b = p3.x - p0.x;
    d = p1.y - p0.y;
    e = p3.y - p0.y;
  } else {
    g = (dx3 * dy2 - dx2 * dy3) / denom;
    h = (dx1 * dy3 - dx3 * dy1) / denom;
    a = p1.x - p0.x + g * p1.x;
    b = p3.x - p0.x + h * p3.x;
    d = p1.y - p0.y + g * p1.y;
    e = p3.y - p0.y + h * p3.y;
  }
  const c = p0.x;
  const f = p0.y;

  // M = [[a, b, c], [d, e, f], [g, h, 1]]，求伴隨矩陣 adj(M)
  const A = e - f * h;
  const B = c * h - b;
  const C = b * f - c * e;
  const D = f * g - d;
  const E = a - c * g;
  const F = c * d - a * f;
  const G = d * h - e * g;
  const H = b * g - a * h;
  const I = a * e - b * d;

  return (x: number, y: number) => {
    const w = G * x + H * y + I;
    const safe = Math.abs(w) < 1e-9 ? 1e-9 : w;
    return {
      u: (A * x + B * y + C) / safe,
      v: (D * x + E * y + F) / safe,
    };
  };
}

/**
 * 結合 Moku 模型輸出與棋盤路數，重建完整盤面陣列與偵測到的四角座標。
 */
export function buildBoardFromMokuOutputs(
  logits: ArrayLike<number>,
  predBoxes: ArrayLike<number>,
  boardSize: BoardSize,
  options: MokuPostprocessOptions = {}
): MokuBoardRecognitionResult {
  const decoded = decodeMokuDetections(logits, predBoxes, options);
  const corners =
    options.overrideCorners && areCornersUsable(options.overrideCorners)
      ? options.overrideCorners
      : orderBoardCorners(decoded.corners);

  const stones: PhotoBoardStone[] = Array.from({ length: boardSize * boardSize }, () => null);
  if (!corners) {
    return {
      stones,
      black: 0,
      white: 0,
      total: 0,
      corners: null,
      detectedCornerCount: decoded.corners.length,
    };
  }

  const mapToBoard = createQuadToUnitSquareMap(corners);
  const lastLine = Math.max(1, boardSize - 1);
  const bestScores = new Float32Array(boardSize * boardSize);
  const maxSnapDist = 0.45;

  const placeStones = (list: readonly MokuDetectionPoint[], color: 'black' | 'white') => {
    for (const pt of list) {
      const { u, v } = mapToBoard(pt.x, pt.y);
      const gx = u * lastLine;
      const gy = v * lastLine;
      const rx = Math.round(gx);
      const ry = Math.round(gy);
      if (rx < 0 || rx >= boardSize || ry < 0 || ry >= boardSize) continue;
      if (Math.hypot(gx - rx, gy - ry) > maxSnapDist) continue;
      const idx = ry * boardSize + rx;
      if (pt.score > bestScores[idx]!) {
        bestScores[idx] = pt.score;
        stones[idx] = color;
      }
    }
  };

  placeStones(decoded.blackStones, 'black');
  placeStones(decoded.whiteStones, 'white');

  let black = 0;
  let white = 0;
  for (const s of stones) {
    if (s === 'black') black += 1;
    else if (s === 'white') white += 1;
  }

  return {
    stones,
    black,
    white,
    total: black + white,
    corners,
    detectedCornerCount: decoded.corners.length,
  };
}
