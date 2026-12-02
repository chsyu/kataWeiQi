import type { BoardSize } from '../types';
import {
  createQuadToUnitSquareMap,
  MOKU_DEFAULT_STONE_THRESHOLD,
  type MokuDetectionPoint,
} from './mokuPostprocess';
import type { CornerFractions } from './photoBoardCorners';

/** 局部題圖可估的奇數格數（與 PhotoBoard 下拉一致）。 */
export const PARTIAL_SCAN_SIZES: BoardSize[] = [5, 7, 9, 11, 13];

/** 高信心：平均格點 residual（格單位）上限。 */
export const PARTIAL_SIZE_HIGH_CONFIDENCE_RESIDUAL_MAX = 0.22;

/** 高信心：最佳分須優於次佳的相對差距。 */
export const PARTIAL_SIZE_HIGH_CONFIDENCE_SCORE_GAP = 0.12;

/** 至少需幾顆有效棋子才估格數。 */
export const PARTIAL_SIZE_MIN_STONES = 2;

export type PartialSizeConfidence = 'high' | 'low';

export type PartialSizeEstimate = {
  size: BoardSize;
  confidence: PartialSizeConfidence;
  score: number;
  meanResidual: number;
  total: number;
};

export type EstimatePartialBoardSizeOptions = {
  candidates?: readonly BoardSize[];
  stoneThreshold?: number;
  highResidualMax?: number;
  highScoreGap?: number;
  minStones?: number;
};

type SizeScore = {
  size: BoardSize;
  score: number;
  meanResidual: number;
  total: number;
  coverage: number;
};

/**
 * 評估單一格數：棋子投影到 UV 後吸附格點的 residual／覆蓋率。
 */
export function scoreBoardSizeForDetections(
  corners: CornerFractions,
  rawBlack: readonly MokuDetectionPoint[],
  rawWhite: readonly MokuDetectionPoint[],
  boardSize: BoardSize,
  stoneThreshold = MOKU_DEFAULT_STONE_THRESHOLD,
): SizeScore {
  const mapToBoard = createQuadToUnitSquareMap(corners);
  const lastLine = Math.max(1, boardSize - 1);
  const occupied = new Map<number, number>();
  let residualSum = 0;
  let sampleCount = 0;
  let minGx: number = boardSize;
  let maxGx = -1;
  let minGy: number = boardSize;
  let maxGy = -1;

  const consider = (list: readonly MokuDetectionPoint[]) => {
    for (const pt of list) {
      if (pt.score < stoneThreshold) continue;
      const { u, v } = mapToBoard(pt.x, pt.y);
      if (u < -0.15 || u > 1.15 || v < -0.15 || v > 1.15) continue;
      const gx = u * lastLine;
      const gy = v * lastLine;
      const rx = Math.round(gx);
      const ry = Math.round(gy);
      const residual = Math.hypot(gx - rx, gy - ry);
      residualSum += residual;
      sampleCount += 1;
      if (rx < 0 || rx >= boardSize || ry < 0 || ry >= boardSize) continue;
      const idx = ry * boardSize + rx;
      const prev = occupied.get(idx) ?? 0;
      if (pt.score > prev) occupied.set(idx, pt.score);
      minGx = Math.min(minGx, rx);
      maxGx = Math.max(maxGx, rx);
      minGy = Math.min(minGy, ry);
      maxGy = Math.max(maxGy, ry);
    }
  };

  consider(rawBlack);
  consider(rawWhite);

  const total = occupied.size;
  const meanResidual = sampleCount > 0 ? residualSum / sampleCount : 1;
  const spanCells =
    maxGx >= 0 ? (maxGx - minGx + 1) * (maxGy - minGy + 1) : 0;
  const coverage = spanCells > 0 ? spanCells / (boardSize * boardSize) : 0;
  // 分數愈高愈好：多子、低 residual、覆蓋合理（懲罰過大空盤）。
  const score =
    total <= 0
      ? -1
      : (total * (1 - Math.min(1, meanResidual * 2)) * (0.35 + 0.65 * Math.min(1, coverage * 1.4)))
        / (1 + Math.max(0, boardSize - 9) * 0.02);

  return { size: boardSize, score, meanResidual, total, coverage };
}

/**
 * 依角點＋原始棋子偵測，在候選奇數格數中估題圖大小。
 */
export function estimatePartialBoardSize(
  corners: CornerFractions,
  rawBlack: readonly MokuDetectionPoint[],
  rawWhite: readonly MokuDetectionPoint[],
  options: EstimatePartialBoardSizeOptions = {},
): PartialSizeEstimate | null {
  const candidates = options.candidates ?? PARTIAL_SCAN_SIZES;
  const stoneThreshold = options.stoneThreshold ?? MOKU_DEFAULT_STONE_THRESHOLD;
  const highResidualMax = options.highResidualMax ?? PARTIAL_SIZE_HIGH_CONFIDENCE_RESIDUAL_MAX;
  const highScoreGap = options.highScoreGap ?? PARTIAL_SIZE_HIGH_CONFIDENCE_SCORE_GAP;
  const minStones = options.minStones ?? PARTIAL_SIZE_MIN_STONES;

  const ranked: SizeScore[] = [];
  for (const size of candidates) {
    ranked.push(scoreBoardSizeForDetections(corners, rawBlack, rawWhite, size, stoneThreshold));
  }
  ranked.sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if (!best || best.total < minStones || best.score < 0) return null;

  const second = ranked[1];
  const gapOk = !second || second.score <= 0
    ? true
    : best.score >= second.score * (1 + highScoreGap) || best.meanResidual + 0.08 < second.meanResidual;
  const residualOk = best.meanResidual <= highResidualMax;
  const confidence: PartialSizeConfidence = gapOk && residualOk ? 'high' : 'low';

  return {
    size: best.size,
    confidence,
    score: best.score,
    meanResidual: best.meanResidual,
    total: best.total,
  };
}
