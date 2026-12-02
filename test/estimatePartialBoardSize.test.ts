import { describe, expect, it } from 'vitest';
import {
  estimatePartialBoardSize,
  scoreBoardSizeForDetections,
} from '../src/utils/estimatePartialBoardSize';
import type { CornerFractions } from '../src/utils/photoBoardCorners';
import type { MokuDetectionPoint } from '../src/utils/mokuPostprocess';

const unitCorners: CornerFractions = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** 在單位正方形上依 N×N 格點放合成棋子（正規化座標）。 */
const gridStones = (n: number, cells: Array<[number, number]>): MokuDetectionPoint[] => {
  const last = Math.max(1, n - 1);
  return cells.map(([gx, gy], i) => ({
    x: gx / last,
    y: gy / last,
    score: 0.9 - i * 0.001,
  }));
};

describe('estimatePartialBoardSize', () => {
  it('scores the true grid size higher than a mismatched size', () => {
    const stones = gridStones(9, [
      [0, 0], [2, 1], [4, 4], [7, 2], [8, 8], [1, 7],
    ]);
    const score9 = scoreBoardSizeForDetections(unitCorners, stones, [], 9);
    const score5 = scoreBoardSizeForDetections(unitCorners, stones, [], 5);
    expect(score9.meanResidual).toBeLessThan(0.05);
    expect(score9.score).toBeGreaterThan(score5.score);
  });

  it('estimates 9x9 with high confidence from a clean 9-grid', () => {
    const stones = gridStones(9, [
      [0, 0], [1, 0], [3, 2], [4, 4], [6, 5], [8, 1], [8, 8], [2, 7],
    ]);
    const estimate = estimatePartialBoardSize(unitCorners, stones, []);
    expect(estimate).not.toBeNull();
    expect(estimate!.size).toBe(9);
    expect(estimate!.confidence).toBe('high');
  });

  it('estimates 7x7 from a 7-grid layout', () => {
    const stones = gridStones(7, [
      [0, 0], [1, 1], [3, 3], [6, 0], [6, 6], [0, 6], [2, 5],
    ]);
    const estimate = estimatePartialBoardSize(unitCorners, stones, []);
    expect(estimate).not.toBeNull();
    expect(estimate!.size).toBe(7);
  });

  it('returns low confidence when scores are close', () => {
    // 極少棋子且落在多個格數都「剛好」的位置 → 門檻放寬後應為 low
    const stones = gridStones(9, [[0, 0], [8, 8]]);
    const estimate = estimatePartialBoardSize(unitCorners, stones, [], {
      highScoreGap: 0.5,
      highResidualMax: 0.05,
    });
    expect(estimate).not.toBeNull();
    expect(estimate!.confidence).toBe('low');
  });

  it('returns null when there are too few stones', () => {
    expect(estimatePartialBoardSize(unitCorners, gridStones(9, [[4, 4]]), [])).toBeNull();
  });
});
