/**
 * 在軸對齊盤面 ROI 上鋪 N×N 網格，於交叉點採樣亮度判黑／白／空。
 * 螢幕題圖近似正對時，此路徑比 CCL 更穩。
 */

import { sampleDiskMedianLuminance } from './imageData';
import type { BoardRoi } from './boardRoi';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import { cornersFromBoardRoi } from './boardRoi';
import type { BoardVisionResult, PartialScanCorner } from './types';

function median(values: number[]): number {
  if (values.length === 0) return 128;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * 在 ROI 內以期望格數鋪網並判子。
 */
export function sampleStonesOnRoiGrid(
  image: ImageData,
  roi: BoardRoi,
  boardSize: number,
  detectedCorner: PartialScanCorner = 'center',
): BoardVisionResult {
  const size = Math.max(5, Math.min(19, boardSize));
  const last = size - 1;
  const pitchX = (roi.x1 - roi.x0) / last;
  const pitchY = (roi.y1 - roi.y0) / last;
  const radius = Math.max(2, Math.min(pitchX, pitchY) * 0.32);

  const samples: number[] = [];
  const coords: Array<{ x: number; y: number }> = [];
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const x = roi.x0 + gx * pitchX;
      const y = roi.y0 + gy * pitchY;
      coords.push({ x, y });
      samples.push(sampleDiskMedianLuminance(image, x, y, radius));
    }
  }

  const mid = median(samples);
  // 用樣本分位數當門檻，較不受少量極端值影響
  const sorted = [...samples].sort((a, b) => a - b);
  const p20 = sorted[Math.floor(sorted.length * 0.2)] ?? mid;
  const p80 = sorted[Math.floor(sorted.length * 0.8)] ?? mid;

  const classify = (strict: boolean): PhotoBoardStone[] =>
    samples.map((lum) => {
      if (strict) {
        if (lum <= p20 && lum < mid - 16) return 'black';
        if (lum >= p80 && lum > mid + 14) return 'white';
        return null;
      }
      // 螢幕題圖對比常偏弱，放寬相對木紋中位的門檻
      if (lum < mid - 12) return 'black';
      if (lum > mid + 10) return 'white';
      return null;
    });

  let stones = classify(true);
  if (stones.filter(Boolean).length < 2) {
    stones = classify(false);
  }

  const filled = stones.filter(Boolean).length;
  const confidence = filled >= 2
    ? Math.min(1, 0.35 + filled * 0.04)
    : filled === 1
      ? 0.2
      : 0.05;

  return {
    boardSize: size,
    stones,
    intersections: coords,
    confidence,
    method: 'tsumego-geometry',
    detectedCorner,
    corners: cornersFromBoardRoi(roi, image.width, image.height),
  };
}
