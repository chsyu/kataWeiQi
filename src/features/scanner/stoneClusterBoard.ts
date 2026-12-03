/**
 * 棋子團定盤：由子團（或外部 seed 點）估格距 → 外推標準 N×N → 軸對齊角點。
 * 不採用整圖假大框；角點須通過品質閘門。
 */

import { findBoardRoi, type BoardRoi } from './boardRoi';
import { isAutoLockCornerQualityOk, isNearFullFrameCorners } from './cornerQuality';
import { assignStonesToGrid, estimatePitchFromCenters } from './gridFit';
import {
  inferBoardSizeFromPitch,
  inferBoardSizeFromStoneSpan,
  type StandardFullBoardSize,
} from './inferBoardSize';
import { loadImageDataFromUrl } from './imageData';
import { cornersFromAxisAlignedGrid } from './partialGeometry';
import { sampleStonesOnRoiGrid } from './roiGridSample';
import { findStoneBlobs } from './tsumegoVision';
import type { BoardVisionResult } from './types';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import type { CornerFractions } from '../../utils/photoBoardCorners';

export type StoneClusterSeed = {
  x: number;
  y: number;
  color: 'black' | 'white';
  score?: number;
};

export type StoneClusterBoardResult = BoardVisionResult & {
  stage: 'stones' | 'empty';
  inferredBoardSize?: StandardFullBoardSize;
};

function roiFromCorners(
  corners: CornerFractions,
  imageWidth: number,
  imageHeight: number,
): BoardRoi {
  const xs = corners.map((c) => c.x * imageWidth);
  const ys = corners.map((c) => c.y * imageHeight);
  return {
    x0: Math.round(Math.min(...xs)),
    y0: Math.round(Math.min(...ys)),
    x1: Math.round(Math.max(...xs)),
    y1: Math.round(Math.max(...ys)),
  };
}

function mergeStoneMaps(
  primary: readonly PhotoBoardStone[],
  secondary: readonly PhotoBoardStone[],
): PhotoBoardStone[] {
  const n = Math.min(primary.length, secondary.length);
  const out: PhotoBoardStone[] = Array.from(
    { length: Math.max(primary.length, secondary.length) },
    () => null,
  );
  for (let i = 0; i < n; i++) {
    const a = primary[i] ?? null;
    const b = secondary[i] ?? null;
    if (a && b) out[i] = a;
    else out[i] = a ?? b;
  }
  return out;
}

function toPixelPoint(
  s: StoneClusterSeed,
  imageWidth: number,
  imageHeight: number,
): StoneClusterSeed {
  const px = s.x >= 0 && s.x <= 1.01 ? s.x * imageWidth : s.x;
  const py = s.y >= 0 && s.y <= 1.01 ? s.y * imageHeight : s.y;
  return { x: px, y: py, color: s.color, score: s.score };
}

function resolveSize(
  requested: number,
  roi: BoardRoi | null,
  blobs: Array<{ x: number; y: number }>,
  pitchX: number,
  pitchY: number,
): StandardFullBoardSize {
  const fallback = (
    requested === 9 || requested === 13 || requested === 19 ? requested : 19
  ) as StandardFullBoardSize;
  if (!(blobs.length >= 2)) return fallback;

  if (roi) {
    const fromPitch = inferBoardSizeFromPitch(
      roi.x1 - roi.x0,
      roi.y1 - roi.y0,
      pitchX,
      pitchY,
    );
    if (fromPitch) return fromPitch;
  }

  const minX = Math.min(...blobs.map((b) => b.x));
  const minY = Math.min(...blobs.map((b) => b.y));
  const spanX = Math.max(...blobs.map((b) => Math.round((b.x - minX) / pitchX)));
  const spanY = Math.max(...blobs.map((b) => Math.round((b.y - minY) / pitchY)));
  if (spanX >= 4 || spanY >= 4) {
    return inferBoardSizeFromStoneSpan(spanX, spanY);
  }
  return fallback;
}

function emptyResult(size: StandardFullBoardSize): StoneClusterBoardResult {
  return {
    boardSize: size,
    stones: Array.from({ length: size * size }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    corners: null,
    stage: 'empty',
    inferredBoardSize: size,
  };
}

function cornersAcceptable(corners: CornerFractions | null): corners is CornerFractions {
  return Boolean(
    corners
    && isAutoLockCornerQualityOk(corners)
    && !isNearFullFrameCorners(corners),
  );
}

/**
 * 將格距候選對齊影像：過大則試半格（每隔一子漏估），並把原點夾在畫面內。
 */
function fitOriginAndPitch(
  minCoord: number,
  maxCoord: number,
  pitch: number,
  boardSize: number,
  imageExtent: number,
): { origin: number; pitch: number } | null {
  if (!(pitch > 0) || boardSize < 2 || !(imageExtent > 0)) return null;

  let p = pitch;
  const maxPitch = (imageExtent * 0.98) / (boardSize - 1);
  // 格距大到放不下 N 路 → 常見為「每隔一子」漏成兩倍格距
  for (let i = 0; i < 2 && p > maxPitch * 1.02; i++) {
    p *= 0.5;
  }
  if (p > maxPitch * 1.05) return null;
  if (p < imageExtent / 120) return null;

  const spanLines = Math.round((maxCoord - minCoord) / p);
  const pad = Math.max(0, boardSize - 1 - spanLines);
  let origin = minCoord - Math.floor(pad / 2) * p;

  if (origin < 0) origin = Math.max(0, minCoord - Math.floor(minCoord / p) * p);
  let end = origin + (boardSize - 1) * p;
  if (end > imageExtent - 1) {
    origin = Math.max(0, imageExtent - 1 - (boardSize - 1) * p);
    end = origin + (boardSize - 1) * p;
  }
  if (end > imageExtent + p * 0.25 || origin < -p * 0.25) return null;
  return { origin, pitch: p };
}

/**
 * 以棋子團鎖定完整盤（軸對齊）。可選注入 Moku raw 點強化候選。
 */
export function recognizeStoneClusterBoardFromImageData(
  image: ImageData,
  boardSize: number,
  options?: { seedPoints?: readonly StoneClusterSeed[] },
): StoneClusterBoardResult {
  const emptySize = (
    boardSize === 9 || boardSize === 13 || boardSize === 19 ? boardSize : 19
  ) as StandardFullBoardSize;

  const roi = findBoardRoi(image);
  const blobs = findStoneBlobs(image, roi);
  const seeds = options?.seedPoints ?? [];

  const points: StoneClusterSeed[] = [];
  for (const b of blobs) {
    points.push({ x: b.x, y: b.y, color: b.color as 'black' | 'white' });
  }
  for (const s of seeds) {
    points.push(toPixelPoint(s, image.width, image.height));
  }

  if (points.length < 2) return emptyResult(emptySize);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minPitch = Math.max(4, Math.min(image.width, image.height) / 80);
  const rawPitchX = estimatePitchFromCenters(xs, { minPitch });
  const rawPitchY = estimatePitchFromCenters(ys, { minPitch });
  if (!rawPitchX || !rawPitchY) return emptyResult(emptySize);

  const size = resolveSize(
    boardSize,
    roi ?? {
      x0: Math.min(...xs),
      y0: Math.min(...ys),
      x1: Math.max(...xs),
      y1: Math.max(...ys),
    },
    points,
    rawPitchX,
    rawPitchY,
  );

  const fitX = fitOriginAndPitch(
    Math.min(...xs),
    Math.max(...xs),
    rawPitchX,
    size,
    image.width,
  );
  const fitY = fitOriginAndPitch(
    Math.min(...ys),
    Math.max(...ys),
    rawPitchY,
    size,
    image.height,
  );
  if (!fitX || !fitY) return emptyResult(size);

  const corners = cornersFromAxisAlignedGrid(
    fitX.origin,
    fitY.origin,
    fitX.pitch,
    fitY.pitch,
    size,
    image.width,
    image.height,
  );
  if (!cornersAcceptable(corners)) return emptyResult(size);

  const boardStones = assignStonesToGrid(
    points.map((p) => ({ x: p.x, y: p.y, color: p.color })),
    fitX.origin,
    fitY.origin,
    fitX.pitch,
    fitY.pitch,
    size,
  );

  const lockedRoi = roiFromCorners(corners, image.width, image.height);
  const sampled = sampleStonesOnRoiGrid(image, lockedRoi, size, 'center');
  const merged = mergeStoneMaps(boardStones, sampled.stones);
  const filled = merged.filter(Boolean).length;
  if (filled < 2) return emptyResult(size);

  return {
    boardSize: size,
    inferredBoardSize: size,
    stones: merged,
    corners,
    intersections: sampled.intersections,
    confidence: Math.min(1, 0.52 + filled * 0.02),
    method: 'tsumego-geometry',
    stage: 'stones',
    detectedCorner: 'center',
  };
}

export async function recognizeStoneClusterBoardFromImageUrl(
  url: string,
  boardSize: number,
  options?: { maxSide?: number; seedPoints?: readonly StoneClusterSeed[] },
): Promise<StoneClusterBoardResult> {
  const image = await loadImageDataFromUrl(url, { maxSide: options?.maxSide ?? 1280 });
  return recognizeStoneClusterBoardFromImageData(image, boardSize, {
    seedPoints: options?.seedPoints,
  });
}
