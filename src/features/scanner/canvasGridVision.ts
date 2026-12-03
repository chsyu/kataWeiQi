/**
 * 無 OpenCV 的完整盤 Canvas 網格擬合（手機預設路徑）。
 * 1) 先找子再推格  2) 不足再木紋 ROI 軸對齊採樣
 * 角點永遠是軸對齊矩形，絕不用 Moku 透視四角。
 */

import { findBoardRoi, cornersFromBoardRoi, type BoardRoi } from './boardRoi';
import { sampleStonesOnRoiGrid } from './roiGridSample';
import { findStoneBlobs } from './tsumegoVision';
import { buildPartialBoardFromStonePoints } from './partialGeometry';
import {
  estimatePitchFromCenters,
  fitEvenSpacedAxis,
} from './gridFit';
import { loadImageDataFromUrl } from './imageData';
import type { BoardVisionResult } from './types';

/** 辨識階段（供 UI 狀態文案） */
export type CanvasFullBoardStage = 'stones' | 'roi' | 'done' | 'empty';

export type CanvasFullBoardResult = BoardVisionResult & {
  stage: CanvasFullBoardStage;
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

/**
 * 完整盤 Canvas 辨識：先找子再推格，不足再 ROI 採樣。
 */
export function recognizeCanvasFullBoardFromImageData(
  image: ImageData,
  boardSize: number,
): CanvasFullBoardResult {
  const size = (boardSize === 9 || boardSize === 13 || boardSize === 19 ? boardSize : 19) as 9 | 13 | 19;
  const empty = (): CanvasFullBoardResult => ({
    boardSize: size,
    stones: Array.from({ length: size * size }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    corners: null,
    stage: 'empty',
  });

  const roi = findBoardRoi(image);
  const blobs = findStoneBlobs(image, roi);

  // A) 先找子再推格
  if (blobs.length >= 2) {
    const fromStones = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: size,
        detectedCorner: 'center',
        fitMode: 'stone-tight',
      },
    );
    const filled = fromStones.stones.filter(Boolean).length;
    if (
      filled >= 2
      && fromStones.corners
      && fromStones.stones.length === size * size
    ) {
      return {
        ...fromStones,
        boardSize: size,
        confidence: Math.min(1, 0.5 + filled * 0.02),
        stage: 'stones',
      };
    }
  }

  // B) 木紋 ROI 軸對齊採樣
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

  const sampled = sampleStonesOnRoiGrid(image, lockedRoi, size, 'center');
  const filled = sampled.stones.filter(Boolean).length;
  const corners = cornersFromBoardRoi(lockedRoi, image.width, image.height);

  return {
    ...sampled,
    boardSize: size,
    corners,
    method: 'tsumego-geometry',
    stage: 'roi',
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
