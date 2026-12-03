/**
 * 軸對齊盤面辨識（適合螢幕／正對拍攝）：
 * 先找棋子推格距，失敗再退回木紋 ROI 網格採樣。
 * 不用透視四角，避免 Moku 角點歪斜。
 */

import { findBoardRoi, cornersFromBoardRoi } from './boardRoi';
import { sampleStonesOnRoiGrid } from './roiGridSample';
import { findStoneBlobs, detectBorderCorner } from './tsumegoVision';
import { buildPartialBoardFromStonePoints } from './partialGeometry';
import { loadImageDataFromUrl } from './imageData';
import type { BoardVisionResult } from './types';

export async function recognizeAxisAlignedBoardFromImageUrl(
  url: string,
  boardSize: number,
  options?: { maxSide?: number },
): Promise<BoardVisionResult> {
  const image = await loadImageDataFromUrl(url, { maxSide: options?.maxSide ?? 1280 });
  return recognizeAxisAlignedBoardFromImageData(image, boardSize);
}

export function recognizeAxisAlignedBoardFromImageData(
  image: ImageData,
  boardSize: number,
): BoardVisionResult {
  const size = Math.max(5, Math.min(19, boardSize));
  const roi = findBoardRoi(image);
  const corner = detectBorderCorner(image, 0.1, roi);

  // A) 先找子再推格（與局部題同一幾何，格線貼齊實際子位）
  const blobs = findStoneBlobs(image, roi);
  if (blobs.length >= 2) {
    const fromStones = buildPartialBoardFromStonePoints(
      blobs.map((b) => ({ x: b.x, y: b.y, color: b.color })),
      {
        imageWidth: image.width,
        imageHeight: image.height,
        expectedBoardSize: size,
        detectedCorner: corner === 'center' ? 'center' : corner,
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
        confidence: Math.min(1, 0.45 + filled * 0.02),
      };
    }
  }

  // B) 木紋 ROI 上鋪 N×N 採樣
  if (roi) {
    const sampled = sampleStonesOnRoiGrid(image, roi, size, corner);
    const filled = sampled.stones.filter(Boolean).length;
    if (filled >= 2) {
      // 用採樣到的子再精煉一次格線
      const points: Array<{ x: number; y: number; color: 'black' | 'white' }> = [];
      for (let i = 0; i < sampled.stones.length; i++) {
        const stone = sampled.stones[i];
        if (!stone || !sampled.intersections?.[i]) continue;
        points.push({
          x: sampled.intersections[i]!.x,
          y: sampled.intersections[i]!.y,
          color: stone,
        });
      }
      if (points.length >= 2) {
        const refined = buildPartialBoardFromStonePoints(points, {
          imageWidth: image.width,
          imageHeight: image.height,
          expectedBoardSize: size,
          detectedCorner: corner === 'center' ? 'center' : corner,
          fitMode: 'stone-tight',
        });
        if (
          refined.stones.filter(Boolean).length >= 2
          && refined.corners
          && refined.stones.length === size * size
        ) {
          return {
            ...refined,
            boardSize: size,
            confidence: Math.max(refined.confidence, sampled.confidence),
          };
        }
      }
      return {
        ...sampled,
        corners: cornersFromBoardRoi(roi, image.width, image.height),
        confidence: Math.min(1, 0.4 + filled * 0.02),
      };
    }

    return {
      boardSize: size,
      stones: sampled.stones,
      confidence: filled > 0 ? 0.15 : 0.05,
      method: 'tsumego-geometry',
      corners: cornersFromBoardRoi(roi, image.width, image.height),
      intersections: sampled.intersections,
      detectedCorner: corner,
    };
  }

  return {
    boardSize: size,
    stones: Array.from({ length: size * size }, () => null),
    confidence: 0,
    method: 'tsumego-geometry',
    corners: null,
  };
}
