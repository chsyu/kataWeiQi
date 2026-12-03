import type { BoardSize } from '../types';
import type { PhotoBoardStone } from './photoBoard';
import { areCornersUsable, type CornerFraction, type CornerFractions } from './photoBoardCorners';

export const MOKU_INPUT_SIZE = 640;
export const MOKU_NUM_QUERIES = 300;
export const MOKU_NUM_CLASSES = 3;
export const MOKU_CLASS_BLACK = 0;
export const MOKU_CLASS_WHITE = 1;
export const MOKU_CLASS_CORNER = 2;

/** Kaya 預設棋子門檻（對應靈敏度顯示值 0.965）。 */
export const MOKU_DEFAULT_STONE_THRESHOLD = 0.035;
/** 角點門檻遠低於棋子，確保盡可能收集候選角。 */
export const MOKU_CORNER_MIN_THRESHOLD = 0.005;
/** 靈敏度顯示值 = 1 - stoneThreshold；範圍約 0.5–1.0。 */
export const MOKU_DEFAULT_SENSITIVITY = 1 - MOKU_DEFAULT_STONE_THRESHOLD;

export type MokuDetectionPoint = {
  x: number;
  y: number;
  score: number;
  classId?: number;
};

export type MokuDecodedDetections = {
  blackStones: MokuDetectionPoint[];
  whiteStones: MokuDetectionPoint[];
  corners: MokuDetectionPoint[];
};

export type MokuPostprocessOptions = {
  stoneThreshold?: number;
  cornerThreshold?: number;
  /** 若提供手動角點，將優先使用這些角點做透視反投影。 */
  overrideCorners?: CornerFractions | null;
  /** moku-v4 的 corner_points 輸出（x, y, score）× N。 */
  cornerPoints?: ArrayLike<number> | null;
};

export type MokuBoardRecognitionResult = {
  stones: PhotoBoardStone[];
  black: number;
  white: number;
  total: number;
  corners: CornerFractions | null;
  cornersDetected: boolean;
  detectedCornerCount: number;
  rawBlackStones: MokuDetectionPoint[];
  rawWhiteStones: MokuDetectionPoint[];
};

export const sigmoid = (value: number): number => 1 / (1 + Math.exp(-value));

/**
 * Kaya 靈敏度顯示值（越高越敏感）→ 實際棋子門檻。
 * 顯示值預設 0.965，對應門檻 0.035。
 */
export function stoneThresholdFromSensitivity(sensitivity: number): number {
  const clamped = Math.max(0.5, Math.min(1, Number.isFinite(sensitivity) ? sensitivity : MOKU_DEFAULT_SENSITIVITY));
  return 1 - clamped;
}

/** 相容舊 0–100 靈敏度或新的 0.5–1.0 顯示值。 */
export function getMokuThresholdsForSensitivity(sensitivity: number): {
  stoneThreshold: number;
  cornerThreshold: number;
} {
  const value = Number.isFinite(sensitivity) ? sensitivity : MOKU_DEFAULT_SENSITIVITY;
  const stoneThreshold =
    value > 1
      ? stoneThresholdFromSensitivity(0.5 + (Math.max(0, Math.min(100, value)) / 100) * 0.5)
      : stoneThresholdFromSensitivity(value);
  return {
    stoneThreshold,
    cornerThreshold: MOKU_CORNER_MIN_THRESHOLD,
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
 * @param options.skipCornerQueries 有 corner head 時略過 DETR query 角點（對齊 Kaya）。
 */
export function decodeMokuDetections(
  logits: ArrayLike<number>,
  predBoxes: ArrayLike<number>,
  options: {
    stoneThreshold?: number;
    cornerThreshold?: number;
    skipCornerQueries?: boolean;
  } = {}
): MokuDecodedDetections {
  const stoneThreshold = options.stoneThreshold ?? MOKU_DEFAULT_STONE_THRESHOLD;
  const cornerThreshold = options.cornerThreshold ?? MOKU_CORNER_MIN_THRESHOLD;
  const skipCornerQueries = Boolean(options.skipCornerQueries);
  const numQueries = Math.min(
    MOKU_NUM_QUERIES,
    Math.floor(logits.length / MOKU_NUM_CLASSES),
    Math.floor(predBoxes.length / 4)
  );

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

    // 角點 class 永遠不當成棋子；有 corner head 時 query 角點整段略過。
    if (bestClass === MOKU_CLASS_CORNER) {
      if (!skipCornerQueries && bestScore >= cornerThreshold) {
        rawCorners.push({ x: cx, y: cy, score: bestScore, classId: bestClass });
      }
      continue;
    }

    if (bestScore >= stoneThreshold) {
      const point: MokuDetectionPoint = { x: cx, y: cy, score: bestScore, classId: bestClass };
      if (bestClass === MOKU_CLASS_BLACK) blackStones.push(point);
      else whiteStones.push(point);
    }
  }

  return {
    blackStones,
    whiteStones,
    // 與 Kaya 相同：約影像對角線 5%（正規化座標下以 0.05 近似）。
    corners: deduplicatePoints(rawCorners, 0.05),
  };
}

/** 單位正方形內縮角點（分數座標）。 */
export function insetFractionCorners(fraction = 0.05): CornerFractions {
  const m = Math.max(0, Math.min(0.45, fraction));
  return [
    { x: m, y: m },
    { x: 1 - m, y: m },
    { x: 1 - m, y: 1 - m },
    { x: m, y: 1 - m },
  ];
}

/** 四角外接矩形面積過小 → 退化（分數座標，影像面積視為 1）。 */
export function areFractionCornersDegenerate(
  corners: CornerFractions,
  minFraction = 0.02,
): boolean {
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const bboxArea =
    (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
  return bboxArea < minFraction;
}

/**
 * 任兩角距離小於影像對角線比例時，展開為內縮預設框。
 * 單位正方形對角線 = √2，minDistFraction 預設 0.05。
 */
export function spreadCollapsedFractionCorners(
  corners: CornerFractions,
  minDistFraction = 0.05,
): { corners: CornerFractions; wasCollapsed: boolean } {
  const minDist = Math.SQRT2 * minDistFraction;
  let collapsed = false;
  for (let i = 0; i < 4 && !collapsed; i++) {
    for (let j = i + 1; j < 4; j++) {
      const d = Math.hypot(
        corners[i]!.x - corners[j]!.x,
        corners[i]!.y - corners[j]!.y,
      );
      if (d < minDist) {
        collapsed = true;
        break;
      }
    }
  }
  if (!collapsed) return { corners, wasCollapsed: false };
  return { corners: insetFractionCorners(0.05), wasCollapsed: true };
}

/** 對偵測角點做退化／塌縮補救（對齊 Kaya 後處理）。 */
export function sanitizeDetectedCorners(corners: CornerFractions): CornerFractions {
  let next = corners;
  if (areFractionCornersDegenerate(next)) {
    next = insetFractionCorners(0.05);
  }
  return spreadCollapsedFractionCorners(next).corners;
}

/** 解析 moku-v4 corner_points（已套用 sigmoid 的 score）。 */
export function decodeCornerPointsHead(
  cornerPoints: ArrayLike<number>,
  cornerThreshold = MOKU_CORNER_MIN_THRESHOLD
): MokuDetectionPoint[] {
  const points: MokuDetectionPoint[] = [];
  for (let i = 0; i + 2 < cornerPoints.length; i += 3) {
    const score = cornerPoints[i + 2] ?? 0;
    if (score < cornerThreshold) continue;
    points.push({
      x: cornerPoints[i] ?? 0,
      y: cornerPoints[i + 1] ?? 0,
      score,
      classId: MOKU_CLASS_CORNER,
    });
  }
  return deduplicatePoints(points, 0.05);
}

function completeFromTwo(
  p1: CornerFraction,
  p2: CornerFraction
): [CornerFraction, CornerFraction, CornerFraction, CornerFraction] {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const hdx = dx / 2;
  const hdy = dy / 2;

  const candidates: Array<[CornerFraction, CornerFraction, CornerFraction, CornerFraction]> = [
    [p1, { x: mx + hdy, y: my - hdx }, p2, { x: mx - hdy, y: my + hdx }],
    [p1, p2, { x: p2.x - dy, y: p2.y + dx }, { x: p1.x - dy, y: p1.y + dx }],
    [p1, p2, { x: p2.x + dy, y: p2.y - dx }, { x: p1.x + dy, y: p1.y - dx }],
  ];

  let best = candidates[0]!;
  let bestScore = -Infinity;
  for (const quad of candidates) {
    let inside = 0;
    let marginSum = 0;
    for (const pt of quad) {
      const marginX = Math.min(pt.x, 1 - pt.x);
      const marginY = Math.min(pt.y, 1 - pt.y);
      if (marginX >= 0 && marginY >= 0) inside += 1;
      marginSum += marginX + marginY;
    }
    const score = inside * 1e6 + marginSum;
    if (score > bestScore) {
      bestScore = score;
      best = quad;
    }
  }
  return best;
}

function completeFromThree(
  pts: readonly [CornerFraction, CornerFraction, CornerFraction]
): [CornerFraction, CornerFraction, CornerFraction, CornerFraction] {
  let best: [CornerFraction, CornerFraction, CornerFraction, CornerFraction] | null = null;
  let bestScore = Infinity;
  for (let diag = 0; diag < 3; diag++) {
    const a = pts[diag]!;
    const b = pts[(diag + 1) % 3]!;
    const c = pts[(diag + 2) % 3]!;
    const p4 = { x: b.x + c.x - a.x, y: b.y + c.y - a.y };
    const score = Math.abs(Math.hypot(a.x - p4.x, a.y - p4.y) - Math.hypot(b.x - c.x, b.y - c.y));
    if (score < bestScore) {
      bestScore = score;
      best = [a, b, c, p4];
    }
  }
  return best ?? [pts[0], pts[1], pts[2], pts[0]];
}

/** 將四點極角排序為 [左上, 右上, 右下, 左下]。 */
export function orderQuadCorners(
  quad: readonly [CornerFraction, CornerFraction, CornerFraction, CornerFraction],
): CornerFractions {
  const cx = (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4;
  const cy = (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4;
  const sorted = [...quad].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  let tlIdx = 0;
  let minSum = Infinity;
  for (let i = 0; i < sorted.length; i++) {
    const sum = sorted[i]!.x + sorted[i]!.y;
    if (sum < minSum) {
      minSum = sum;
      tlIdx = i;
    }
  }
  return [
    sorted[tlIdx]!,
    sorted[(tlIdx + 1) % 4]!,
    sorted[(tlIdx + 2) % 4]!,
    sorted[(tlIdx + 3) % 4]!,
  ];
}

function shoelaceArea(corners: CornerFractions): number {
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

/**
 * 從 ≥4 個角點候選中選面積最大、且通過 areCornersUsable 的凸四邊形。
 * 避免「高分前四點」含雜點導致格線嚴重歪斜。
 */
export function selectLargestUsableQuad(
  points: readonly CornerFraction[],
  maxCandidates = 12,
): CornerFractions | null {
  if (points.length < 4) return null;
  const candidates = points.slice(0, Math.max(4, Math.min(maxCandidates, points.length)));
  let best: CornerFractions | null = null;
  let bestArea = -1;

  const n = candidates.length;
  for (let i = 0; i < n - 3; i++) {
    for (let j = i + 1; j < n - 2; j++) {
      for (let k = j + 1; k < n - 1; k++) {
        for (let l = k + 1; l < n; l++) {
          const ordered = orderQuadCorners([
            candidates[i]!,
            candidates[j]!,
            candidates[k]!,
            candidates[l]!,
          ]);
          if (!areCornersUsable(ordered)) continue;
          const area = shoelaceArea(ordered);
          if (area > bestArea) {
            bestArea = area;
            best = ordered;
          }
        }
      }
    }
  }
  return best;
}

/**
 * 將偵測到的角點排序為 [左上, 右上, 右下, 左下]。
 * 對齊 Kaya：2／3 點幾何補齊；4+ 先取分數最高前四點。
 * 若高分雜點造成四邊形面積明顯偏小，改採最大可用外四角，避免格線縮在盤心漏邊子。
 */
export function orderBoardCorners(corners: readonly MokuDetectionPoint[]): CornerFractions | null {
  if (corners.length < 2) return null;

  // 分數由高到低（decode／dedupe 通常已排序，此處再保證一次）
  const sorted = [...corners].sort((a, b) => b.score - a.score);
  const asFractions = sorted.map((pt) => ({ x: pt.x, y: pt.y }));
  if (asFractions.length === 2) {
    const ordered = orderQuadCorners(completeFromTwo(asFractions[0]!, asFractions[1]!));
    return areCornersUsable(ordered) ? ordered : null;
  }
  if (asFractions.length === 3) {
    const ordered = orderQuadCorners(
      completeFromThree([asFractions[0]!, asFractions[1]!, asFractions[2]!]),
    );
    return areCornersUsable(ordered) ? ordered : null;
  }

  const top4 = asFractions.slice(0, 4) as [
    CornerFraction,
    CornerFraction,
    CornerFraction,
    CornerFraction,
  ];
  const orderedTop4 = orderQuadCorners(top4);
  const top4Ok = areCornersUsable(orderedTop4) ? orderedTop4 : null;
  if (asFractions.length === 4) {
    return top4Ok;
  }

  const largest = selectLargestUsableQuad(asFractions);
  if (!top4Ok) return largest;
  if (!largest) return top4Ok;

  const top4Area = shoelaceArea(top4Ok);
  const largestArea = shoelaceArea(largest);
  // 高分前四點若面積不到最大可用四邊形的 55%，視為雜點污染，改用外四角
  if (largestArea > 1e-6 && top4Area / largestArea < 0.55) {
    return largest;
  }
  return top4Ok;
}

/**
 * 建立由「影像四邊形座標」反投影回「標準棋盤 [0, 1] x [0, 1]」的單應性映射函式。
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

/** 單位正方形 → 影像四邊形（用於在照片上畫格線／棋子標記）。 */
export function createUnitSquareToQuadMap(
  corners: CornerFractions
): (u: number, v: number) => { x: number; y: number } {
  const [p0, p1, p2, p3] = corners;
  // 與 createQuadToUnitSquareMap 使用同一組前向係數（單位正方形 → 四邊形），再直接套用。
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

  return (u: number, v: number) => {
    const w = g * u + h * v + 1;
    const safe = Math.abs(w) < 1e-9 ? 1e-9 : w;
    return {
      x: (a * u + b * v + c) / safe,
      y: (d * u + e * v + f) / safe,
    };
  };
}

function emptyResult(
  boardSize: BoardSize,
  detectedCornerCount: number,
  rawBlack: MokuDetectionPoint[] = [],
  rawWhite: MokuDetectionPoint[] = []
): MokuBoardRecognitionResult {
  return {
    stones: Array.from({ length: boardSize * boardSize }, () => null),
    black: 0,
    white: 0,
    total: 0,
    corners: null,
    cornersDetected: false,
    detectedCornerCount,
    rawBlackStones: rawBlack,
    rawWhiteStones: rawWhite,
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
  const hasCornerHead = Boolean(options.cornerPoints && options.cornerPoints.length >= 6);
  // 有 corner head 時略過 query 角點；不足 2 點時再以不略過方式備援解一次。
  let decoded = decodeMokuDetections(logits, predBoxes, {
    stoneThreshold: options.stoneThreshold ?? MOKU_DEFAULT_STONE_THRESHOLD,
    cornerThreshold: options.cornerThreshold ?? MOKU_CORNER_MIN_THRESHOLD,
    skipCornerQueries: hasCornerHead,
  });

  let cornerCandidates = hasCornerHead
    ? decodeCornerPointsHead(options.cornerPoints!, options.cornerThreshold ?? MOKU_CORNER_MIN_THRESHOLD)
    : decoded.corners;

  if (cornerCandidates.length < 2) {
    const fallbackDecoded = hasCornerHead
      ? decodeMokuDetections(logits, predBoxes, {
          stoneThreshold: options.stoneThreshold ?? MOKU_DEFAULT_STONE_THRESHOLD,
          cornerThreshold: options.cornerThreshold ?? MOKU_CORNER_MIN_THRESHOLD,
          skipCornerQueries: false,
        })
      : decoded;
    if (hasCornerHead) {
      decoded = {
        blackStones: decoded.blackStones,
        whiteStones: decoded.whiteStones,
        corners: fallbackDecoded.corners,
      };
    }
    if (fallbackDecoded.corners.length >= 2) {
      cornerCandidates = fallbackDecoded.corners;
    }
  }

  const override =
    options.overrideCorners && areCornersUsable(options.overrideCorners)
      ? options.overrideCorners
      : null;
  let corners = override ?? orderBoardCorners(cornerCandidates);

  if (!corners) {
    // 角點不足：不塞整圖內縮假框（避免自動鎖定後棋子亂吸附）。
    // 仍保留 raw 偵測點供後續手動對齊後 remap。
    return emptyResult(boardSize, cornerCandidates.length, decoded.blackStones, decoded.whiteStones);
  }

  // 對齊 Kaya：塌縮角點 spread／sanitize 後仍回傳結果，讓 UI 可拖角修正（不改走古典備援）。
  if (!override) {
    corners = sanitizeDetectedCorners(corners);
  }

  const mapToBoard = createQuadToUnitSquareMap(corners);
  const lastLine = Math.max(1, boardSize - 1);
  const stones: PhotoBoardStone[] = Array.from({ length: boardSize * boardSize }, () => null);
  const bestScores = new Float32Array(boardSize * boardSize);

  const placeStones = (list: readonly MokuDetectionPoint[], color: 'black' | 'white') => {
    for (const pt of list) {
      const { u, v } = mapToBoard(pt.x, pt.y);
      // 角點略內縮時，邊子會落在 [-ε,1+ε]；小幅夾取避免漏掉邊線棋子
      const margin = 0.045;
      if (u < -margin || u > 1 + margin || v < -margin || v > 1 + margin) continue;
      const cu = Math.min(1, Math.max(0, u));
      const cv = Math.min(1, Math.max(0, v));
      const rx = Math.round(cu * lastLine);
      const ry = Math.round(cv * lastLine);
      if (rx < 0 || rx >= boardSize || ry < 0 || ry >= boardSize) continue;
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
    cornersDetected: true,
    detectedCornerCount: cornerCandidates.length,
    rawBlackStones: decoded.blackStones,
    rawWhiteStones: decoded.whiteStones,
  };
}

/** 僅用既有原始偵測點 + 新角點／門檻重映射棋盤（不必重跑推論）。 */
export function remapStonesWithCorners(
  rawBlack: readonly MokuDetectionPoint[],
  rawWhite: readonly MokuDetectionPoint[],
  corners: CornerFractions,
  boardSize: BoardSize,
  stoneThreshold = MOKU_DEFAULT_STONE_THRESHOLD
): { stones: PhotoBoardStone[]; black: number; white: number; total: number } {
  const mapToBoard = createQuadToUnitSquareMap(corners);
  const lastLine = Math.max(1, boardSize - 1);
  const stones: PhotoBoardStone[] = Array.from({ length: boardSize * boardSize }, () => null);
  const bestScores = new Float32Array(boardSize * boardSize);

  const place = (list: readonly MokuDetectionPoint[], color: 'black' | 'white') => {
    for (const pt of list) {
      if (pt.score < stoneThreshold) continue;
      const { u, v } = mapToBoard(pt.x, pt.y);
      const margin = 0.045;
      if (u < -margin || u > 1 + margin || v < -margin || v > 1 + margin) continue;
      const cu = Math.min(1, Math.max(0, u));
      const cv = Math.min(1, Math.max(0, v));
      const rx = Math.round(cu * lastLine);
      const ry = Math.round(cv * lastLine);
      if (rx < 0 || rx >= boardSize || ry < 0 || ry >= boardSize) continue;
      const idx = ry * boardSize + rx;
      if (pt.score > bestScores[idx]!) {
        bestScores[idx] = pt.score;
        stones[idx] = color;
      }
    }
  };

  place(rawBlack, 'black');
  place(rawWhite, 'white');

  let black = 0;
  let white = 0;
  for (const s of stones) {
    if (s === 'black') black += 1;
    else if (s === 'white') white += 1;
  }
  return { stones, black, white, total: black + white };
}
