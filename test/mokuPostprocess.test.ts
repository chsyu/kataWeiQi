import { describe, expect, it } from 'vitest';
import {
  buildBoardFromMokuOutputs,
  createQuadToUnitSquareMap,
  orderBoardCorners,
} from '../src/utils/mokuPostprocess';
import type { CornerFractions } from '../src/utils/photoBoardCorners';

describe('mokuPostprocess', () => {
  it('orders four unordered corners into TL, TR, BR, BL', () => {
    const ordered = orderBoardCorners([
      { x: 0.85, y: 0.82, score: 0.9 },
      { x: 0.15, y: 0.12, score: 0.95 },
      { x: 0.12, y: 0.85, score: 0.88 },
      { x: 0.88, y: 0.14, score: 0.92 },
    ]);
    expect(ordered).not.toBeNull();
    expect(ordered![0]).toEqual({ x: 0.15, y: 0.12 });
    expect(ordered![1]).toEqual({ x: 0.88, y: 0.14 });
    expect(ordered![2]).toEqual({ x: 0.85, y: 0.82 });
    expect(ordered![3]).toEqual({ x: 0.12, y: 0.85 });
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

  it('reconstructs board stones from synthetic RT-DETR outputs', () => {
    // 4 corners + 2 stones (black at (0,0), white at (4,4) on 9x9)
    const logits = new Float32Array([
      -5, -5, 4, // corner TL
      -5, -5, 4, // corner TR
      -5, -5, 4, // corner BR
      -5, -5, 4, // corner BL
      4, -5, -5, // black at TL (0,0)
      -5, 4, -5, // white at center (4,4)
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
    expect(result.black).toBe(1);
    expect(result.white).toBe(1);
    expect(result.stones[0]).toBe('black');
    expect(result.stones[4 * 9 + 4]).toBe('white');
  });
});
