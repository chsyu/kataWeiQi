/**
 * 無 OpenCV 的完整盤 Canvas 網格擬合（手機預設路徑）。
 * 先找子推格距 → 推斷 9／13／19 → 鎖定角點後全交叉點亮度判子。
 */

import { findBoardRoi, cornersFromBoardRoi, type BoardRoi } from './boardRoi';
import { isAutoLockCornerQualityOk, isNearFullFrameCorners } from './cornerQuality';
import { sampleStonesOnRoiGrid } from './roiGridSample';
import { findStoneBlobs } from './tsumegoVision';
import { buildPartialBoardFromStonePoints } from './partialGeometry';
import {
  estimatePitchFromCenters,
  fitEvenSpacedAxis,
} from './gridFit';
import {
  inferBoardSizeFromPitch,
  inferBoardSizeFromStoneSpan,
  type StandardFullBoardSize,
} from './inferBoardSize';
import { loadImageDataFromUrl } from './imageData';
import type { BoardVisionResult } from './types';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import type { CornerFractions } from '../../utils/photoBoardCorners';

function cornersOkForAutoLock(corners: CornerFractions | null | undefined): boolean {
  return Boolean(
    corners
    && isAutoLockCornerQualityOk(corners)
    && !isNearFullFrameCorners(corners),
  );
}

export type CanvasFullBoardStage = 'stones' | 'roi' | 'done' | 'empty';

export type CanvasFullBoardResult = BoardVisionResult & {
  stage: CanvasFullBoardStage;
  /** 由幾何推斷的標準路數（可能與傳入 boardSize 不同） */
  inferredBoardSize?: StandardFullBoardSize;
};

function refineRoiWithStonePitch(
  roi: BoardRoi,
  stoneXs: number[],
  stoneYs: number[],
  boardSize: number,
): BoardRoi {
  if (stoneXs.length < 2 || stoneYs.length < 2) return roi;
  const minPitch = Math.max(4, Math.min(roi.x1 - roi.x0, roi.y1 - roi.y0) / (boardSize * 2));
  const pitchX = estimatePitchFromCenters(stoneXs, { minPitch });
  const pitchY = estimatePitchFromCenters(stoneYs, { minPitch });
  if (!pitchX || !pitchY) return roi;

  const xFit = fitEvenSpacedAxis(stoneXs, boardSize, { minPitch: pitchX * 0.5 });
  const yFit = fitEvenSpacedAxis(stoneYs, boardSize, { minPitch: pitchY * 0.5 });
  if (!xFit || !yFit) return roi;

  const xs = xFit.coords;
  const ys = yFit.coords;
  const x0 = xs[0]!;
  const x1 = xs[xs.length - 1]!;
  const y0 = ys[0]!;
  const y1 = ys[ys.length - 1]!;

  const cx = (roi.x0 + roi.x1) / 2;
  const cy = (roi.y0 + roi.y1) / 2;
  const gridCx = (x0 + x1) / 2;
  const gridCy = (y0 + y1) / 2;
  if (Math.abs(gridCx - cx) > (roi.x1 - roi.x0) * 0.35) return roi;
  if (Math.abs(gridCy - cy) > (roi.y1 - roi.y0) * 0.35) return roi;
  if (x1 - x0 < (roi.x1 - roi.x0) * 0.45) return roi;
  if (y1 - y0 < (roi.y1 - roi.y0) * 0.45) return roi;

  return {
    x0: Math.round(Math.min(x0, x1)),
    y0: Math.round(Math.min(y0, y1)),
    x1: Math.round(Math.max(x0, x1)),
    y1: Math.round(Math.max(y0, y1)),
  };
}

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
  const out: PhotoBoardStone[] = Array.from({ length: Math.max(primary.length, secondary.length) }, () => null);
  for (let i = 0; i < n; i++) {
    const a = primary[i] ?? null;
    const b = secondary[i] ?? null;
    if (a && b) out[i] = a;
    else out[i] = a ?? b;
  }
  return out;
}

function resolveSize(
  requested: number,
  roi: BoardRoi | null,
  blobs: Array<{ x: number; y: number }>,
): StandardFullBoardSize {
  const fallback = (requested === 9 || requested === 13 || requested === 19 ? requested : 19) as StandardFullBoardSize;
  if (!(blobs.length >= 2) || !roi) return fallback;

  const minPitch = Math.max(4, Math.min(roi.x1 - roi.x0, roi.y1 - roi.y0) / 40);
  const pitchX = estimatePitchFromCenters(blobs.map((b) => b.x), { minPitch });
  const pitchY = estimatePitchFromCenters(blobs.map((b) => b.y), { minPitch });
  if (!pitchX || !pitchY) return fallback;

  // 優先：ROI 邊長 ÷ 格距 → 路數（9x9 拍成預設 19 時可糾正）
  const fromPitch = inferBoardSizeFromPitch(
    roi.x1 - roi.x0,
    roi.y1 - roi.y0,
    pitchX,
    pitchY,
  );
  if (fromPitch) return fromPitch;

  const minX = Math.min(...blobs.map((b) => b.x));
  const minY = Math.min(...blobs.map((b) => b.y));
  const spanX = Math.max(...blobs.map((b) => Math.round((b.x - minX) / pitchX)));
  const spanY = Math.max(...blobs.map((b) => Math.round((b.y - minY) / pitchY)));
  if (spanX >= 6 || spanY >= 6) {
    return inferBoardSizeFromStoneSpan(spanX, spanY);
  }
  return fallback;
}

export function recognizeCanvasFullBoardFromImageData(
  image: ImageData,
  boardSize: number,
): CanvasFullBoardResult {
  const emptySize = (boardSize === 9 || boardSize === 13 || boardSize === 19 ? boardSize : 19) as StandardFullBoardSize;
  const empty = (): CanvasFullBoardResult => ({
    boardSize: emptySize,
    stones: Array.from({ length: emptySize * emptySize }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    corners: null,
    stage: 'empty',
    inferredBoardSize: emptySize,
  });

  const roi = findBoardRoi(image);
  const blobs = findStoneBlobs(image, roi);
  const size = resolveSize(boardSize, roi, blobs);

  // A) 先找子再推格 → 用推斷路數定格，再亮度補子
  if (blobs.length >= 2) {
    const fromStones = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color as 'black' | 'white' })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: size,
        detectedCorner: 'center',
        fitMode: 'stone-tight',
      },
    );
    const geomFilled = fromStones.stones.filter(Boolean).length;
    if (
      geomFilled >= 2
      && fromStones.corners
      && fromStones.stones.length === size * size
      && cornersOkForAutoLock(fromStones.corners)
    ) {
      const lockedRoi = roiFromCorners(fromStones.corners, image.width, image.height);
      const sampled = sampleStonesOnRoiGrid(image, lockedRoi, size, 'center');
      const merged = mergeStoneMaps(fromStones.stones, sampled.stones);
      const filled = merged.filter(Boolean).length;
      return {
        boardSize: size,
        inferredBoardSize: size,
        stones: merged,
        corners: fromStones.corners,
        intersections: sampled.intersections ?? fromStones.intersections,
        confidence: Math.min(1, 0.5 + filled * 0.02),
        method: 'tsumego-geometry',
        stage: 'stones',
        detectedCorner: 'center',
      };
    }
  }

  if (!roi) return empty();

  let lockedRoi = roi;
  if (blobs.length >= 2) {
    lockedRoi = refineRoiWithStonePitch(
      roi,
      blobs.map((b) => b.x),
      blobs.map((b) => b.y),
      size,
    );
  }

  const roiCorners = cornersFromBoardRoi(lockedRoi, image.width, image.height);
  if (!cornersOkForAutoLock(roiCorners)) {
    return empty();
  }

  const sampled = sampleStonesOnRoiGrid(image, lockedRoi, size, 'center');
  let stones = sampled.stones;
  if (blobs.length >= 2) {
    const fromBlobs = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color as 'black' | 'white' })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: size,
        detectedCorner: 'center',
        fitMode: 'pad-center',
      },
    );
    if (
      fromBlobs.stones.length === size * size
      && cornersOkForAutoLock(fromBlobs.corners)
    ) {
      stones = mergeStoneMaps(fromBlobs.stones, sampled.stones);
    }
  }

  const filled = stones.filter(Boolean).length;
  return {
    boardSize: size,
    inferredBoardSize: size,
    stones,
    corners: roiCorners,
    intersections: sampled.intersections,
    method: 'tsumego-geometry',
    stage: 'roi',
    detectedCorner: 'center',
    confidence: filled >= 2
      ? Math.min(1, 0.45 + filled * 0.025)
      : filled === 1
        ? 0.22
        : 0.15,
  };
}

export async function recognizeCanvasFullBoardFromImageUrl(
  url: string,
  boardSize: number,
  options?: { maxSide?: number },
): Promise<CanvasFullBoardResult> {
  const image = await loadImageDataFromUrl(url, { maxSide: options?.maxSide ?? 1280 });
  return recognizeCanvasFullBoardFromImageData(image, boardSize);
}
