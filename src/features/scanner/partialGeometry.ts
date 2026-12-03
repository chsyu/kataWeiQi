/**
 * 局部題圖幾何定格：由棋子影像座標推網格與軸對齊四角，
 * 不依賴全盤四角透視（局部截圖上 Moku 角點常嚴重歪斜）。
 */

import type { CornerFractions } from '../../utils/photoBoardCorners';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import {
  assignStonesToGrid,
  inferGridFromStoneCenters,
  type Point2D,
} from './gridFit';
import type { BoardVisionResult, PartialScanCorner } from './types';

export type DetectedStonePoint = Point2D & {
  color: 'black' | 'white';
  score?: number;
};

export function cornersFromAxisAlignedGrid(
  originX: number,
  originY: number,
  pitchX: number,
  pitchY: number,
  boardSize: number,
  imageWidth: number,
  imageHeight: number,
): CornerFractions | null {
  if (!(imageWidth > 0) || !(imageHeight > 0) || boardSize < 2) return null;
  if (!(pitchX > 0) || !(pitchY > 0)) return null;
  const max = boardSize - 1;
  const tl = { x: originX / imageWidth, y: originY / imageHeight };
  const tr = { x: (originX + max * pitchX) / imageWidth, y: originY / imageHeight };
  const br = {
    x: (originX + max * pitchX) / imageWidth,
    y: (originY + max * pitchY) / imageHeight,
  };
  const bl = { x: originX / imageWidth, y: (originY + max * pitchY) / imageHeight };
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min(1, Math.max(0, p.x)),
    y: Math.min(1, Math.max(0, p.y)),
  });
  return [clamp(tl), clamp(tr), clamp(br), clamp(bl)];
}

function oddBoardSizeNear(n: number): number {
  const clamped = Math.max(5, Math.min(19, Math.round(n)));
  return clamped % 2 === 0 ? clamped + 1 : clamped;
}

/**
 * 由偵測到的棋子點建立局部盤面（軸對齊網格）。
 */
export function buildPartialBoardFromStonePoints(
  stones: readonly DetectedStonePoint[],
  options: {
    imageWidth: number;
    imageHeight: number;
    expectedBoardSize?: number;
    minScore?: number;
    detectedCorner?: PartialScanCorner;
  },
): BoardVisionResult & { corners: CornerFractions | null } {
  const minScore = options.minScore ?? 0;
  const filtered = stones.filter((s) => (s.score ?? 1) >= minScore);
  const emptySize = options.expectedBoardSize ?? 9;
  const empty = (): BoardVisionResult & { corners: CornerFractions | null } => ({
    boardSize: emptySize,
    stones: Array.from({ length: emptySize * emptySize }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    detectedCorner: options.detectedCorner ?? 'center',
    corners: null,
  });

  if (filtered.length < 2) return empty();

  const centers = filtered.map((s) => ({ x: s.x, y: s.y }));
  // 影像可為像素或 0..1 正規化；minPitch 需隨座標系縮放
  const extent = Math.min(options.imageWidth, options.imageHeight);
  const minPitch = Math.max(extent * 0.01, extent / 80);
  const grid = inferGridFromStoneCenters(centers, {
    boardSize: options.expectedBoardSize,
    minPitch,
  });
  if (!grid) return empty();

  const boardSize = options.expectedBoardSize
    ? oddBoardSizeNear(options.expectedBoardSize)
    : oddBoardSizeNear(grid.boardSize);

  const minGx = Math.min(...filtered.map((b) => Math.round((b.x - grid.originX) / grid.pitchX)));
  const maxGx = Math.max(...filtered.map((b) => Math.round((b.x - grid.originX) / grid.pitchX)));
  const minGy = Math.min(...filtered.map((b) => Math.round((b.y - grid.originY) / grid.pitchY)));
  const maxGy = Math.max(...filtered.map((b) => Math.round((b.y - grid.originY) / grid.pitchY)));
  const spanX = maxGx - minGx;
  const spanY = maxGy - minGy;
  const padX = Math.max(0, boardSize - 1 - spanX);
  const padY = Math.max(0, boardSize - 1 - spanY);
  const startGx = minGx - Math.floor(padX / 2);
  const startGy = minGy - Math.floor(padY / 2);
  const originX = grid.originX + startGx * grid.pitchX;
  const originY = grid.originY + startGy * grid.pitchY;

  const boardStones: PhotoBoardStone[] = assignStonesToGrid(
    filtered.map((b) => ({ x: b.x, y: b.y, color: b.color })),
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

  const filled = boardStones.filter(Boolean).length;
  const confidence = Math.min(
    1,
    0.4 + (filled / Math.max(2, filtered.length)) * 0.4 + Math.min(filtered.length, 16) * 0.02,
  );

  return {
    boardSize,
    stones: boardStones,
    intersections,
    confidence,
    method: 'tsumego-geometry',
    detectedCorner: options.detectedCorner ?? 'center',
    corners: cornersFromAxisAlignedGrid(
      originX,
      originY,
      grid.pitchX,
      grid.pitchY,
      boardSize,
      options.imageWidth,
      options.imageHeight,
    ),
  };
}
