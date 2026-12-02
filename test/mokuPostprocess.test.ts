import { describe, expect, it } from 'vitest';
import {
  buildBoardFromMokuOutputs,
  createQuadToUnitSquareMap,
  createUnitSquareToQuadMap,
  getMokuThresholdsForSensitivity,
  MOKU_CORNER_MIN_THRESHOLD,
  MOKU_DEFAULT_SENSITIVITY,
  MOKU_DEFAULT_STONE_THRESHOLD,
  orderBoardCorners,
  stoneThresholdFromSensitivity,
} from '../src/utils/mokuPostprocess';
import type { CornerFractions } from '../src/utils/photoBoardCorners';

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

  it('picks the largest usable outer quad when junk corner scores outrank true corners', () => {
    // 兩個靠近中心的高分雜點若被 slice(0,4) 會壓扁棋盤；應選外圍大正方形。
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
    expect(ordered![2]!.x).toBeCloseTo(0.85, 5);
    expect(ordered![3]!.x).toBeCloseTo(0.12, 5);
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
});
