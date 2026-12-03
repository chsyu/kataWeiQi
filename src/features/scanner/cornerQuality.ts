/**
 * 自動抓角品質閘門：擋蝴蝶結、整圖假大框、極端透視歪斜。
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
  /** 相對整張圖的最小面積（預設 0.08） */
  minAreaFraction?: number;
  /** 相對整張圖的最大面積（預設 0.88）— 擋整圖假大框 */
  maxAreaFraction?: number;
  /** 相鄰邊長比上限（預設 3.2） */
  maxEdgeRatio?: number;
  /** 對角中點偏移上限（正規化，預設 0.12） */
  maxDiagonalMidOffset?: number;
};

/**
 * 角點是否可當「自動定格成功」採用（比 areCornersUsable 更嚴）。
 */
export function isAutoLockCornerQualityOk(
  corners: CornerFractions | null | undefined,
  options: CornerQualityOptions = {},
): boolean {
  if (!corners || !areCornersUsable(corners)) return false;

  const minArea = options.minAreaFraction ?? 0.08;
  const maxArea = options.maxAreaFraction ?? 0.88;
  const maxEdgeRatio = options.maxEdgeRatio ?? 3.2;
  const maxDiagOff = options.maxDiagonalMidOffset ?? 0.12;

  const area = shoelaceArea(corners);
  // 單位正方形面積最大為 1；實際為影像分數座標
  if (area < minArea || area > maxArea) return false;

  const [tl, tr, br, bl] = corners;
  const edges = [
    dist(tl, tr),
    dist(tr, br),
    dist(br, bl),
    dist(bl, tl),
  ];
  const minE = Math.min(...edges);
  const maxE = Math.max(...edges);
  if (!(minE > 1e-4) || maxE / minE > maxEdgeRatio) return false;

  // 輕透視可接受；對角中點應接近（擋極端非平面／亂序）
  const midAc = { x: (tl.x + br.x) / 2, y: (tl.y + br.y) / 2 };
  const midBd = { x: (tr.x + bl.x) / 2, y: (tr.y + bl.y) / 2 };
  if (dist(midAc, midBd) > maxDiagOff) return false;

  // 不應幾乎貼齊影像四角（整圖預設框特徵）
  const nearBorder = (p: { x: number; y: number }) =>
    p.x < 0.04 || p.x > 0.96 || p.y < 0.04 || p.y > 0.96;
  if (corners.every(nearBorder) && area > 0.7) return false;

  return true;
}

/** 角點是否幾乎蓋滿整張圖（失敗回退／假大框特徵）。 */
export function isNearFullFrameCorners(corners: CornerFractions | null | undefined): boolean {
  if (!corners) return false;
  return shoelaceArea(corners) > 0.85;
}
