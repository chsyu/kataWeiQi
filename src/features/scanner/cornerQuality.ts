/**
 * 自動抓角品質閘門：擋蝴蝶結、整圖假大框、極端透視歪斜。
 * 另提供診斷說明，方便對照 Kaya 成功／本地失敗原因。
 */

import { areCornersUsable, type CornerFractions } from '../../utils/photoBoardCorners';

function dist(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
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

export type CornerQualityOptions = {
  /** 相對整張圖的最小面積（預設 0.06，略寬於舊 0.08 以免誤殺） */
  minAreaFraction?: number;
  /** 相對整張圖的最大面積（預設 0.92）— 擋整圖假大框 */
  maxAreaFraction?: number;
  /** 相鄰邊長比上限（預設 3.8） */
  maxEdgeRatio?: number;
  /** 對角中點偏移上限（正規化，預設 0.16） */
  maxDiagonalMidOffset?: number;
};

export type CornerQualityRejectReason =
  | 'missing'
  | 'unusable'
  | 'area-too-small'
  | 'area-too-large'
  | 'edge-ratio'
  | 'diagonal-skew'
  | 'near-full-frame-border'
  | 'near-full-frame';

export type CornerQualityDiagnosis = {
  ok: boolean;
  reason: CornerQualityRejectReason | null;
  area: number;
  edgeRatio: number;
  diagonalMidOffset: number;
  nearFullFrame: boolean;
};

/**
 * 診斷角點為何通過／未通過自動定格閘門（供 console／UI 除錯）。
 */
export function diagnoseAutoLockCornerQuality(
  corners: CornerFractions | null | undefined,
  options: CornerQualityOptions = {},
): CornerQualityDiagnosis {
  if (!corners) {
    return {
      ok: false,
      reason: 'missing',
      area: 0,
      edgeRatio: 0,
      diagonalMidOffset: 0,
      nearFullFrame: false,
    };
  }
  if (!areCornersUsable(corners)) {
    return {
      ok: false,
      reason: 'unusable',
      area: shoelaceArea(corners),
      edgeRatio: 0,
      diagonalMidOffset: 0,
      nearFullFrame: isNearFullFrameCorners(corners),
    };
  }

  const minArea = options.minAreaFraction ?? 0.06;
  const maxArea = options.maxAreaFraction ?? 0.92;
  const maxEdgeRatio = options.maxEdgeRatio ?? 3.8;
  const maxDiagOff = options.maxDiagonalMidOffset ?? 0.16;

  const area = shoelaceArea(corners);
  const [tl, tr, br, bl] = corners;
  const edges = [
    dist(tl, tr),
    dist(tr, br),
    dist(br, bl),
    dist(bl, tl),
  ];
  const minE = Math.min(...edges);
  const maxE = Math.max(...edges);
  const edgeRatio = minE > 1e-4 ? maxE / minE : Infinity;

  const midAc = { x: (tl.x + br.x) / 2, y: (tl.y + br.y) / 2 };
  const midBd = { x: (tr.x + bl.x) / 2, y: (tr.y + bl.y) / 2 };
  const diagonalMidOffset = dist(midAc, midBd);
  const nearFullFrame = area > 0.85;

  if (area < minArea) {
    return { ok: false, reason: 'area-too-small', area, edgeRatio, diagonalMidOffset, nearFullFrame };
  }
  if (area > maxArea) {
    return { ok: false, reason: 'area-too-large', area, edgeRatio, diagonalMidOffset, nearFullFrame };
  }
  if (!(minE > 1e-4) || edgeRatio > maxEdgeRatio) {
    return { ok: false, reason: 'edge-ratio', area, edgeRatio, diagonalMidOffset, nearFullFrame };
  }
  if (diagonalMidOffset > maxDiagOff) {
    return { ok: false, reason: 'diagonal-skew', area, edgeRatio, diagonalMidOffset, nearFullFrame };
  }

  const nearBorder = (p: { x: number; y: number }) =>
    p.x < 0.04 || p.x > 0.96 || p.y < 0.04 || p.y > 0.96;
  if (corners.every(nearBorder) && area > 0.7) {
    return {
      ok: false,
      reason: 'near-full-frame-border',
      area,
      edgeRatio,
      diagonalMidOffset,
      nearFullFrame,
    };
  }

  return { ok: true, reason: null, area, edgeRatio, diagonalMidOffset, nearFullFrame };
}

/**
 * 角點是否可當「自動定格成功」採用（比 areCornersUsable 更嚴）。
 */
export function isAutoLockCornerQualityOk(
  corners: CornerFractions | null | undefined,
  options: CornerQualityOptions = {},
): boolean {
  return diagnoseAutoLockCornerQuality(corners, options).ok;
}

/** 角點是否幾乎蓋滿整張圖（失敗回退／假大框特徵）。 */
export function isNearFullFrameCorners(corners: CornerFractions | null | undefined): boolean {
  if (!corners) return false;
  return shoelaceArea(corners) > 0.88;
}
