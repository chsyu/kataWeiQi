/**
 * 在軸對齊盤面 ROI 上鋪 N×N 網格，於交叉點採樣亮度判黑／白／空。
 * 以「木紋基準亮度」分類，避免子很多時全域中位數被棋子拉歪而漏判。
 */

import { sampleAnnularLuminanceStats, type AnnularLuminanceStats } from './imageData';
import type { BoardRoi } from './boardRoi';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import { cornersFromBoardRoi } from './boardRoi';
import type { BoardVisionResult, PartialScanCorner } from './types';

function median(values: number[]): number {
  if (values.length === 0) return 128;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** 取中段樣本中位數當木紋基準（排除最暗／最亮的棋子極端值）。 */
export function estimateWoodLuminance(samples: readonly number[]): number {
  if (samples.length === 0) return 128;
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  // 子很多時中段仍可能偏；再取 p35–p65 較接近木紋
  const lo = Math.floor(n * 0.35);
  const hi = Math.max(lo + 1, Math.ceil(n * 0.65));
  return median(sorted.slice(lo, hi));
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
  // 略縮小採樣半徑，減少吃到鄰格／格線
  const radius = Math.max(2, Math.min(pitchX, pitchY) * 0.28);

  const stats: AnnularLuminanceStats[] = [];
  const coords: Array<{ x: number; y: number }> = [];
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const x = roi.x0 + gx * pitchX;
      const y = roi.y0 + gy * pitchY;
      coords.push({ x, y });
      stats.push(
        sampleAnnularLuminanceStats(image, x, y, radius, {
          innerRatio: 0.4,
          darkBelow: 105,
          brightAbove: 195,
        }),
      );
    }
  }

  const samples = stats.map((s) => s.median);
  const wood = estimateWoodLuminance(samples);
  const sorted = [...samples].sort((a, b) => a - b);
  const p15 = sorted[Math.floor(sorted.length * 0.15)] ?? wood;
  const p85 = sorted[Math.floor(sorted.length * 0.85)] ?? wood;
  const minBody = 0.4;

  const classify = (blackDelta: number, whiteDelta: number): PhotoBoardStone[] =>
    samples.map((lum, i) => {
      const body = stats[i]!;
      // 相對木紋 + 分位雙重條件：降低反光／摩尔紋誤判
      if (lum <= wood - blackDelta || (lum <= p15 && lum < wood - blackDelta * 0.55)) {
        return body.darkFraction >= minBody ? 'black' : null;
      }
      if (lum >= wood + whiteDelta || (lum >= p85 && lum > wood + whiteDelta * 0.55)) {
        return body.brightFraction >= minBody ? 'white' : null;
      }
      return null;
    });

  // 保守 → 適中 → 寬鬆：取「有子較多且不過度膨脹」的結果
  const passes: PhotoBoardStone[][] = [
    classify(28, 26),
    classify(18, 16),
    classify(12, 11),
  ];

  const score = (stones: PhotoBoardStone[]) => {
    const filled = stones.filter(Boolean).length;
    // 罰過分滿盤（幾乎每點都有子多半是門檻太鬆）
    const maxReasonable = Math.max(8, Math.floor(size * size * 0.85));
    if (filled > maxReasonable) return filled * 0.25;
    return filled;
  };

  let best = passes[0]!;
  let bestScore = score(best);
  for (let i = 1; i < passes.length; i++) {
    const candidate = passes[i]!;
    const s = score(candidate);
    // 寬鬆版需明顯多抓到子才採用，避免反光造成滿盤假子
    if (s >= bestScore + Math.max(2, Math.floor(size * 0.35))) {
      best = candidate;
      bestScore = s;
    } else if (best.filter(Boolean).length < 2 && s > bestScore) {
      best = candidate;
      bestScore = s;
    }
  }

  // 合併：保守結果為底，適中／寬鬆只填補「原本空點」且對比夠清楚的格
  const moderate = passes[1]!;
  const loose = passes[2]!;
  const merged: PhotoBoardStone[] = best.map((stone, i) => {
    if (stone) return stone;
    const lum = samples[i]!;
    const body = stats[i]!;
    const fill = moderate[i] ?? loose[i];
    if (!fill) return null;
    // 空點補子需相對木紋仍有足夠差距，且環帶夠「實心」
    if (fill === 'black' && lum <= wood - 10 && body.darkFraction >= minBody) return 'black';
    if (fill === 'white' && lum >= wood + 9 && body.brightFraction >= minBody) return 'white';
    return null;
  });

  // 若合併後明顯優於 best，採用合併
  const stones = score(merged) >= score(best) ? merged : best;
  const filled = stones.filter(Boolean).length;
  const confidence = filled >= 2
    ? Math.min(1, 0.4 + filled * 0.03)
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
