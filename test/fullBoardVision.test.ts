import { describe, expect, it } from 'vitest';
import {
  clusterAxisPositions,
  fitGridFromAxes,
  intersectionsFromGrid,
} from '../src/features/scanner/gridFit';

/**
 * OpenCV WASM 在 Vitest／部分 CI 無法穩定初始化，故此處以純函式路徑
 * 驗證通道 B 的網格擬合邏輯；完整 Hough 流程在瀏覽器手動驗證。
 */
describe('fullBoardVision grid pipeline (no WASM)', () => {
  it('builds a 9×9 intersection grid from clustered axes', () => {
    const pitch = 20;
    const origin = 30;
    const segments = [];
    for (let i = 0; i < 9; i++) {
      const y = origin + i * pitch;
      const x = origin + i * pitch;
      segments.push({ x1: origin, y1: y, x2: origin + 8 * pitch, y2: y });
      segments.push({ x1: x, y1: origin, x2: x, y2: origin + 8 * pitch });
    }
    const { horizontalYs, verticalXs } = clusterAxisPositions(segments, {
      minLength: 40,
      mergeTol: 3,
    });
    expect(horizontalYs.length).toBeGreaterThanOrEqual(7);
    expect(verticalXs.length).toBeGreaterThanOrEqual(7);

    const grid = fitGridFromAxes(verticalXs, horizontalYs, 9);
    expect(grid).not.toBeNull();
    expect(grid!.xs).toHaveLength(9);
    expect(grid!.ys).toHaveLength(9);
    expect(intersectionsFromGrid(grid!).length).toBe(81);
    expect(grid!.pitchX).toBeCloseTo(20, 0);
  });
});
