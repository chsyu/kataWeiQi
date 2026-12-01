import type { BoardSize } from '../types';
import type { PhotoBoardStone } from './photoBoard';
import {
  cornerFractionToElementPoint,
  type CornerFraction,
  type CornerFractions,
} from './photoBoardCorners';
import { createQuadToUnitSquareMap, createUnitSquareToQuadMap } from './mokuPostprocess';

export const CORNER_HANDLE_COLORS = ['#22d3ee', '#f472b6', '#4ade80', '#facc15'] as const;

export type OverlayPoint = { x: number; y: number };

/** 在元素座標中產生透視格線（水平 + 垂直各 boardSize 條）。 */
export function buildPerspectiveGridLines(
  corners: CornerFractions,
  boardSize: BoardSize,
  elementWidth: number,
  elementHeight: number,
  naturalWidth: number,
  naturalHeight: number
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const map = createUnitSquareToQuadMap(corners);
  const last = Math.max(1, boardSize - 1);
  const toElement = (u: number, v: number): OverlayPoint => {
    const frac = map(u, v);
    return cornerFractionToElementPoint(frac, elementWidth, elementHeight, naturalWidth, naturalHeight);
  };

  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (let i = 0; i < boardSize; i++) {
    const t = i / last;
    const a = toElement(0, t);
    const b = toElement(1, t);
    lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    const c = toElement(t, 0);
    const d = toElement(t, 1);
    lines.push({ x1: c.x, y1: c.y, x2: d.x, y2: d.y });
  }
  return lines;
}

/** 將盤面交叉點投影到照片元素座標。 */
export function projectStoneMarkers(
  stones: readonly PhotoBoardStone[],
  corners: CornerFractions,
  boardSize: BoardSize,
  elementWidth: number,
  elementHeight: number,
  naturalWidth: number,
  naturalHeight: number
): Array<{ index: number; color: 'black' | 'white'; x: number; y: number }> {
  const map = createUnitSquareToQuadMap(corners);
  const last = Math.max(1, boardSize - 1);
  const markers: Array<{ index: number; color: 'black' | 'white'; x: number; y: number }> = [];

  for (let index = 0; index < stones.length; index++) {
    const color = stones[index];
    if (color !== 'black' && color !== 'white') continue;
    const x = index % boardSize;
    const y = Math.floor(index / boardSize);
    const frac = map(x / last, y / last);
    const pt = cornerFractionToElementPoint(
      frac,
      elementWidth,
      elementHeight,
      naturalWidth,
      naturalHeight
    );
    markers.push({ index, color, x: pt.x, y: pt.y });
  }
  return markers;
}

/** 將照片上的點反投影為最近的交叉點索引；超出盤外則回傳 null。 */
export function hitTestBoardIntersection(
  fraction: CornerFraction,
  corners: CornerFractions,
  boardSize: BoardSize
): number | null {
  const map = createQuadToUnitSquareMap(corners);
  const { u, v } = map(fraction.x, fraction.y);
  const last = Math.max(1, boardSize - 1);
  const gx = Math.round(u * last);
  const gy = Math.round(v * last);
  if (gx < 0 || gx >= boardSize || gy < 0 || gy >= boardSize) return null;
  // 允許稍微超出單位正方形邊界的點仍吸附（手指粗細）
  if (u < -0.08 || u > 1.08 || v < -0.08 || v > 1.08) return null;
  return gy * boardSize + gx;
}
