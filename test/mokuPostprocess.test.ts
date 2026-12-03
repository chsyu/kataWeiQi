import { describe, expect, it } from 'vitest';
import {
  areFractionCornersDegenerate,
  buildBoardFromMokuOutputs,
  createQuadToUnitSquareMap,
  createUnitSquareToQuadMap,
  decodeMokuDetections,
  getMokuThresholdsForSensitivity,
  insetFractionCorners,
  MOKU_CORNER_MIN_THRESHOLD,
  MOKU_DEFAULT_SENSITIVITY,
  MOKU_DEFAULT_STONE_THRESHOLD,
  orderBoardCorners,
  sanitizeDetectedCorners,
  spreadCollapsedFractionCorners,
  stoneThresholdFromSensitivity,
} from '../src/utils/mokuPostprocess';
import type { CornerFractions } from '../src/utils/photoBoardCorners';
import { diagnoseAutoLockCornerQuality } from '../src/features/scanner/cornerQuality';
import { mergeFillEmptyOnly } from '../src/features/scanner/cornerStoneSample';
import { computeHomography, applyHomography, estimateGridInWarped } from '../src/features/scanner/perspectiveWarp';
import { kmeans3 } from '../src/features/scanner/warpedStoneClassify';

describe('mokuPostprocess', () => {
  it('matches Kaya default stone threshold and sensitivity display', () => {
    expect(MOKU_DEFAULT_STONE_THRESHOLD).toBe(0.035);
    expect(MOKU_CORNER_MIN_THRESHOLD).toBe(0.005);
    expect(MOKU_DEFAULT_SENSITIVITY).toBeCloseTo(0.965, 5);
    expect(stoneThresholdFromSensitivity(0.965)).toBeCloseTo(0.035, 5);
    expect(getMokuThresholdsForSensitivity(0.965).stoneThreshold).toBeCloseTo(0.035, 5);
    expect(getMokuThresholdsForSensitivity(0.965).cornerThreshold).toBe(0.005);
  });

  it('orders four unordered corners into TL, TR, BR, BL', () => {
    const ordered = orderBoardCorners([
      { x: 0.85, y: 0.82, score: 0.9 },
      { x: 0.15, y: 0.12, score: 0.95 },
      { x: 0.12, y: 0.85, score: 0.88 },
      { x: 0.88, y: 0.14, score: 0.92 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered![0]!.x).toBeCloseTo(0.15, 5);
    expect(ordered![0]!.y).toBeCloseTo(0.12, 5);
    expect(ordered![1]!.x).toBeCloseTo(0.88, 5);
    expect(ordered![1]!.y).toBeCloseTo(0.14, 5);
    expect(ordered![2]!.x).toBeCloseTo(0.85, 5);
    expect(ordered![2]!.y).toBeCloseTo(0.82, 5);
    expect(ordered![3]!.x).toBeCloseTo(0.12, 5);
    expect(ordered![3]!.y).toBeCloseTo(0.85, 5);
  });

  it('falls back to largest usable quad when top-4 scores are polluted by near-center noise', () => {
    // 高分雜點若讓 top-4 面積明顯偏小，改採最大可用外四角，避免格線縮在盤心。
    const ordered = orderBoardCorners([
      { x: 0.48, y: 0.48, score: 0.99 },
      { x: 0.52, y: 0.49, score: 0.98 },
      { x: 0.15, y: 0.12, score: 0.9 },
      { x: 0.88, y: 0.14, score: 0.89 },
      { x: 0.85, y: 0.82, score: 0.88 },
      { x: 0.12, y: 0.85, score: 0.87 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered![0]!.x).toBeCloseTo(0.15, 5);
    expect(ordered![0]!.y).toBeCloseTo(0.12, 5);
    expect(ordered![1]!.x).toBeCloseTo(0.88, 5);
    expect(ordered![1]!.y).toBeCloseTo(0.14, 5);
    expect(ordered![2]!.x).toBeCloseTo(0.85, 5);
    expect(ordered![2]!.y).toBeCloseTo(0.82, 5);
    expect(ordered![3]!.x).toBeCloseTo(0.12, 5);
    expect(ordered![3]!.y).toBeCloseTo(0.85, 5);
  });

  it('keeps Kaya top-4 when it already spans a healthy board quad', () => {
    const ordered = orderBoardCorners([
      { x: 0.12, y: 0.10, score: 0.99 },
      { x: 0.90, y: 0.11, score: 0.98 },
      { x: 0.88, y: 0.90, score: 0.97 },
      { x: 0.11, y: 0.89, score: 0.96 },
      { x: 0.50, y: 0.50, score: 0.50 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered![0]!.x).toBeCloseTo(0.12, 5);
    expect(ordered![0]!.y).toBeCloseTo(0.10, 5);
    expect(ordered![2]!.x).toBeCloseTo(0.88, 5);
    expect(ordered![2]!.y).toBeCloseTo(0.90, 5);
  });

  it('completes a missing 4th corner when 3 corners are detected', () => {
    const ordered = orderBoardCorners([
      { x: 0.1, y: 0.1, score: 0.9 },
      { x: 0.9, y: 0.1, score: 0.9 },
      { x: 0.1, y: 0.9, score: 0.9 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered![2]!.x).toBeCloseTo(0.9, 5);
    expect(ordered![2]!.y).toBeCloseTo(0.9, 5);
  });

  it('completes a square from only 2 diagonal corners', () => {
    const ordered = orderBoardCorners([
      { x: 0.2, y: 0.2, score: 0.9 },
      { x: 0.8, y: 0.8, score: 0.9 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered!.length).toBe(4);
  });

  it('maps perspective quad corners back to unit square corners', () => {
    const quad: CornerFractions = [
      { x: 0.2, y: 0.15 },
      { x: 0.8, y: 0.18 },
      { x: 0.92, y: 0.88 },
      { x: 0.08, y: 0.85 },
    ];
    const map = createQuadToUnitSquareMap(quad);
    expect(map(0.2, 0.15).u).toBeCloseTo(0, 4);
    expect(map(0.2, 0.15).v).toBeCloseTo(0, 4);
    expect(map(0.8, 0.18).u).toBeCloseTo(1, 4);
    expect(map(0.8, 0.18).v).toBeCloseTo(0, 4);
    expect(map(0.92, 0.88).u).toBeCloseTo(1, 4);
    expect(map(0.92, 0.88).v).toBeCloseTo(1, 4);
    expect(map(0.08, 0.85).u).toBeCloseTo(0, 4);
    expect(map(0.08, 0.85).v).toBeCloseTo(1, 4);
  });

  it('round-trips unit-square coordinates through forward and inverse maps', () => {
    const quad: CornerFractions = [
      { x: 0.2, y: 0.15 },
      { x: 0.8, y: 0.18 },
      { x: 0.92, y: 0.88 },
      { x: 0.08, y: 0.85 },
    ];
    const forward = createUnitSquareToQuadMap(quad);
    const inverse = createQuadToUnitSquareMap(quad);
    const mid = forward(0.5, 0.5);
    const back = inverse(mid.x, mid.y);
    expect(back.u).toBeCloseTo(0.5, 4);
    expect(back.v).toBeCloseTo(0.5, 4);
  });

  it('reconstructs board stones from synthetic RT-DETR outputs', () => {
    const logits = new Float32Array([
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      4, -5, -5,
      -5, 4, -5,
    ]);
    const predBoxes = new Float32Array([
      0.1, 0.1, 0.05, 0.05,
      0.9, 0.1, 0.05, 0.05,
      0.9, 0.9, 0.05, 0.05,
      0.1, 0.9, 0.05, 0.05,
      0.1, 0.1, 0.04, 0.04,
      0.5, 0.5, 0.04, 0.04,
    ]);

    const result = buildBoardFromMokuOutputs(logits, predBoxes, 9);
    expect(result.detectedCornerCount).toBe(4);
    expect(result.cornersDetected).toBe(true);
    expect(result.black).toBe(1);
    expect(result.white).toBe(1);
    expect(result.stones[0]).toBe('black');
    expect(result.stones[4 * 9 + 4]).toBe('white');
  });

  it('falls back to DETR query corners when the corner head is too weak', () => {
    const logits = new Float32Array([
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      4, -5, -5,
    ]);
    const predBoxes = new Float32Array([
      0.1, 0.1, 0.05, 0.05,
      0.9, 0.1, 0.05, 0.05,
      0.9, 0.9, 0.05, 0.05,
      0.1, 0.9, 0.05, 0.05,
      0.5, 0.5, 0.04, 0.04,
    ]);
    // corner head 全是低分噪音 → 應改用 query 四角
    const cornerPoints = new Float32Array([
      0.01, 0.01, 0.001,
      0.02, 0.02, 0.001,
      0.03, 0.03, 0.001,
      0.04, 0.04, 0.001,
      0.05, 0.05, 0.001,
      0.06, 0.06, 0.001,
      0.07, 0.07, 0.001,
      0.08, 0.08, 0.001,
    ]);
    const result = buildBoardFromMokuOutputs(logits, predBoxes, 9, { cornerPoints });
    expect(result.cornersDetected).toBe(true);
    expect(result.corners).not.toBeNull();
    expect(result.black).toBe(1);
  });

  it('keeps low-confidence stones that Kaya would accept', () => {
    // sigmoid(logit) ≈ 0.05 when logit ≈ -2.94
    const logits = new Float32Array([
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      -2.94, -5, -5,
    ]);
    const predBoxes = new Float32Array([
      0.1, 0.1, 0.05, 0.05,
      0.9, 0.1, 0.05, 0.05,
      0.9, 0.9, 0.05, 0.05,
      0.1, 0.9, 0.05, 0.05,
      0.5, 0.5, 0.04, 0.04,
    ]);
    const result = buildBoardFromMokuOutputs(logits, predBoxes, 9, {
      stoneThreshold: MOKU_DEFAULT_STONE_THRESHOLD,
    });
    expect(result.black).toBe(1);
  });

  it('clamps near-edge stones just outside the corner quad onto the board rim', () => {
    // 四角略內縮時，真正邊子會落在 u/v 略小於 0；應夾取到第 0 路而非丟棄
    const logits = new Float32Array([
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      -5, -5, 4,
      4, -5, -5,
    ]);
    const predBoxes = new Float32Array([
      0.2, 0.2, 0.05, 0.05,
      0.8, 0.2, 0.05, 0.05,
      0.8, 0.8, 0.05, 0.05,
      0.2, 0.8, 0.05, 0.05,
      0.18, 0.5, 0.04, 0.04,
    ]);
    const result = buildBoardFromMokuOutputs(logits, predBoxes, 9, {
      stoneThreshold: MOKU_DEFAULT_STONE_THRESHOLD,
    });
    expect(result.corners).not.toBeNull();
    expect(result.black).toBe(1);
    expect(result.stones[4 * 9 + 0]).toBe('black');
  });

  it('skips DETR corner queries when skipCornerQueries is set', () => {
    const logits = new Float32Array([
      -5, -5, 4,
      4, -5, -5,
    ]);
    const predBoxes = new Float32Array([
      0.1, 0.1, 0.05, 0.05,
      0.5, 0.5, 0.04, 0.04,
    ]);
    const withCorners = decodeMokuDetections(logits, predBoxes, { skipCornerQueries: false });
    const skipped = decodeMokuDetections(logits, predBoxes, { skipCornerQueries: true });
    expect(withCorners.corners.length).toBe(1);
    expect(skipped.corners.length).toBe(0);
    expect(skipped.blackStones.length).toBe(1);
  });

  it('sanitizes collapsed corners and still returns a usable board (Kaya-style)', () => {
    const collapsed: CornerFractions = [
      { x: 0.5, y: 0.5 },
      { x: 0.51, y: 0.5 },
      { x: 0.5, y: 0.51 },
      { x: 0.51, y: 0.51 },
    ];
    expect(areFractionCornersDegenerate(collapsed)).toBe(true);
    expect(spreadCollapsedFractionCorners(collapsed).wasCollapsed).toBe(true);
    const fixed = sanitizeDetectedCorners(collapsed);
    expect(areFractionCornersDegenerate(fixed)).toBe(false);
    expect(fixed[0]!.x).toBeCloseTo(0.05, 5);

    // 四角間距足以通過 dedupe，但 bbox 仍退化 → sanitize 後仍回傳可用角點（不走 emptyResult）
    const logits = new Float32Array([
      -5, -5, 8,
      -5, -5, 8,
      -5, -5, 8,
      -5, -5, 8,
      4, -5, -5,
    ]);
    const predBoxes = new Float32Array([
      0.45, 0.45, 0.02, 0.02,
      0.55, 0.45, 0.02, 0.02,
      0.55, 0.55, 0.02, 0.02,
      0.45, 0.55, 0.02, 0.02,
      0.5, 0.5, 0.04, 0.04,
    ]);
    const result = buildBoardFromMokuOutputs(logits, predBoxes, 9);
    expect(result.cornersDetected).toBe(true);
    expect(result.corners).not.toBeNull();
    expect(areFractionCornersDegenerate(result.corners!)).toBe(false);
    expect(result.corners![0]!.x).toBeCloseTo(0.05, 5);
  });

  it('provides inset fraction corners helper', () => {
    const inset = insetFractionCorners(0.1);
    expect(inset[0]).toEqual({ x: 0.1, y: 0.1 });
    expect(inset[2]).toEqual({ x: 0.9, y: 0.9 });
  });
});

describe('scan parity helpers', () => {
  it('diagnoses auto-lock corner quality reasons', () => {
    const good: CornerFractions = [
      { x: 0.12, y: 0.1 },
      { x: 0.88, y: 0.12 },
      { x: 0.9, y: 0.9 },
      { x: 0.1, y: 0.88 },
    ];
    expect(diagnoseAutoLockCornerQuality(good).ok).toBe(true);
    expect(diagnoseAutoLockCornerQuality(null).reason).toBe('missing');
  });

  it('mergeFillEmptyOnly never overwrites primary stones', () => {
    const primary = ['black', null, 'white'] as const;
    const filler = ['white', 'black', null] as const;
    const merged = mergeFillEmptyOnly([...primary], [...filler]);
    expect(merged[0]).toBe('black');
    expect(merged[1]).toBe('black');
    expect(merged[2]).toBe('white');
  });

  it('kmeans3 separates three brightness clusters', () => {
    const values = [
      ...Array.from({ length: 20 }, () => -30 + Math.random()),
      ...Array.from({ length: 20 }, () => Math.random()),
      ...Array.from({ length: 20 }, () => 30 + Math.random()),
    ];
    const [lo, mid, hi] = kmeans3(values);
    expect(lo).toBeLessThan(mid);
    expect(mid).toBeLessThan(hi);
    expect(hi - lo).toBeGreaterThan(40);
  });

  it('homography maps unit square corners to themselves', () => {
    const src = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ] as const;
    const dst = [
      { x: 10, y: 10 },
      { x: 90, y: 10 },
      { x: 90, y: 90 },
      { x: 10, y: 90 },
    ] as const;
    const H = computeHomography([...src], [...dst]);
    expect(H).not.toBeNull();
    const p = applyHomography(H!, 0, 0);
    expect(p.x).toBeCloseTo(10, 5);
    expect(p.y).toBeCloseTo(10, 5);
    const grid = estimateGridInWarped(800);
    expect(grid[0].x).toBeCloseTo(48, 5);
  });
});
