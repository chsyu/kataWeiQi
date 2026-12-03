import { describe, expect, it } from 'vitest';
import {
  buildPartialBoardFromStonePoints,
  cornersFromAxisAlignedGrid,
} from '../src/features/scanner/partialGeometry';

describe('partialGeometry', () => {
  it('builds axis-aligned corners from a grid', () => {
    const corners = cornersFromAxisAlignedGrid(0.1, 0.2, 0.05, 0.05, 5, 1, 1);
    expect(corners).not.toBeNull();
    expect(corners![0].x).toBeCloseTo(0.1, 5);
    expect(corners![0].y).toBeCloseTo(0.2, 5);
    expect(corners![1].x).toBeCloseTo(0.3, 5);
    expect(corners![2].y).toBeCloseTo(0.4, 5);
  });

  it('assigns stones onto an inferred partial grid without perspective warp', () => {
    const pitch = 0.08;
    const ox = 0.2;
    const oy = 0.25;
    const points = [
      { x: ox, y: oy, color: 'black' as const },
      { x: ox + 2 * pitch, y: oy, color: 'white' as const },
      { x: ox + pitch, y: oy + 2 * pitch, color: 'black' as const },
      { x: ox + 3 * pitch, y: oy + 3 * pitch, color: 'white' as const },
    ];
    const result = buildPartialBoardFromStonePoints(points, {
      imageWidth: 1,
      imageHeight: 1,
      expectedBoardSize: 9,
    });
    expect(result.stones.filter(Boolean).length).toBe(4);
    expect(result.confidence).toBeGreaterThanOrEqual(0.25);
    expect(result.corners).not.toBeNull();
    // 軸對齊：上邊兩角 y 應接近
    expect(Math.abs(result.corners![0].y - result.corners![1].y)).toBeLessThan(0.02);
    expect(Math.abs(result.corners![0].x - result.corners![3].x)).toBeLessThan(0.02);
  });
});
