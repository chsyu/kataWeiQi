import type { BoardSize, Player, RegionOfInterest } from '../types';
import type { PhotoBoardStone } from './photoBoard';

/** 局部題圖貼到完整棋盤的哪個角落。 */
export type BoardCornerPlacement = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/**
 * 依局部題圖格數選擇匯入用的標準棋盤：取「嚴格大於局部格數」的最小 9／13／19。
 * 例：7→9、9→13、11→13、13→19。
 */
export function targetFullBoardSizeFromPartial(partialSize: number): BoardSize {
  if (!(partialSize > 0) || !Number.isFinite(partialSize)) return 19;
  if (partialSize < 9) return 9;
  if (partialSize < 13) return 13;
  return 19;
}

export const BOARD_CORNER_PLACEMENTS: BoardCornerPlacement[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
];

export function placementOffset(
  partialSize: number,
  fullSize: number,
  corner: BoardCornerPlacement,
): { ox: number; oy: number } {
  const max = Math.max(0, fullSize - partialSize);
  switch (corner) {
    case 'top-right':
      return { ox: max, oy: 0 };
    case 'bottom-left':
      return { ox: 0, oy: max };
    case 'bottom-right':
      return { ox: max, oy: max };
    default:
      return { ox: 0, oy: 0 };
  }
}

/**
 * 將局部 N×N 辨識結果映射到完整棋盤一角的擺子列表。
 */
export function mapPartialStonesToFullBoard(
  stones: readonly PhotoBoardStone[],
  partialSize: number,
  fullSize: BoardSize,
  corner: BoardCornerPlacement,
): Array<{ x: number; y: number; player: Player }> {
  if (partialSize <= 0 || stones.length !== partialSize * partialSize) return [];
  if (partialSize > fullSize) return [];

  const { ox, oy } = placementOffset(partialSize, fullSize, corner);
  const placed: Array<{ x: number; y: number; player: Player }> = [];
  for (let y = 0; y < partialSize; y++) {
    for (let x = 0; x < partialSize; x++) {
      const stone = stones[y * partialSize + x];
      if (!stone) continue;
      placed.push({ x: ox + x, y: oy + y, player: stone });
    }
  }
  return placed;
}

/**
 * 依局部圖內棋子重心猜測題目來自哪個角（貼到全盤同名角落）。
 */
export function guessCornerFromPartialStones(
  stones: readonly PhotoBoardStone[],
  partialSize: number,
): BoardCornerPlacement {
  if (partialSize <= 0 || stones.length !== partialSize * partialSize) return 'top-left';

  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = 0; y < partialSize; y++) {
    for (let x = 0; x < partialSize; x++) {
      if (!stones[y * partialSize + x]) continue;
      sumX += x;
      sumY += y;
      count += 1;
    }
  }
  if (count === 0) return 'top-left';

  const mid = (partialSize - 1) / 2;
  const cx = sumX / count;
  const cy = sumY / count;
  const right = cx > mid;
  const bottom = cy > mid;
  if (bottom && right) return 'bottom-right';
  if (bottom) return 'bottom-left';
  if (right) return 'top-right';
  return 'top-left';
}

/**
 * 由已貼到全盤的棋子計算 ROI（可加 margin）。
 */
export function regionFromPlacedStones(
  placed: ReadonlyArray<{ x: number; y: number }>,
  fullSize: BoardSize,
  margin = 1,
): RegionOfInterest | null {
  if (placed.length === 0) return null;
  // 必須標成 number：否則 xMin/yMin 被推成 BoardSize，Math.min 回傳 number 會觸發 TS2322
  let xMin: number = fullSize;
  let xMax = -1;
  let yMin: number = fullSize;
  let yMax = -1;
  for (const { x, y } of placed) {
    xMin = Math.min(xMin, x);
    xMax = Math.max(xMax, x);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }
  if (xMax < 0) return null;
  const m = Math.max(0, Math.floor(margin));
  return {
    xMin: Math.max(0, xMin - m),
    xMax: Math.min(fullSize - 1, xMax + m),
    yMin: Math.max(0, yMin - m),
    yMax: Math.min(fullSize - 1, yMax + m),
  };
}

/** 將局部擺子展開為完整棋盤長度的 stones 陣列（供 buildPhotoBoardSetupSgf）。 */
export function expandPlacedStonesToGrid(
  placed: ReadonlyArray<{ x: number; y: number; player: Player }>,
  fullSize: BoardSize,
): PhotoBoardStone[] {
  const grid: PhotoBoardStone[] = Array.from({ length: fullSize * fullSize }, () => null);
  for (const { x, y, player } of placed) {
    if (x < 0 || y < 0 || x >= fullSize || y >= fullSize) continue;
    grid[y * fullSize + x] = player;
  }
  return grid;
}
