import { describe, expect, it } from 'vitest';
import {
  assignStonesToGrid,
  clusterAxisPositions,
  estimatePitchFromCenters,
  fitGridFromAxes,
  fitEvenSpacedAxis,
  histogramPeak,
  inferGridFromStoneCenters,
  mergeClosePositions,
} from '../src/features/scanner/gridFit';
import { detectBorderCorner, recognizeTsumegoFromImageData } from '../src/features/scanner/tsumegoVision';

/** Node 測試環境可能沒有 ImageData，提供最小相容實作 */
function makeImageData(data: Uint8ClampedArray, width: number, height: number): ImageData {
  if (typeof ImageData !== 'undefined') {
    try {
      return new ImageData(data, width, height);
    } catch {
      // fall through
    }
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}

describe('scanner gridFit', () => {
  it('finds histogram peak near the true pitch', () => {
    const values = [19, 20, 21, 39, 40, 41, 60, 20.5, 40.2];
    const peak = histogramPeak(values, 2, 5);
    expect(peak).not.toBeNull();
    expect(peak!).toBeGreaterThanOrEqual(18);
    expect(peak!).toBeLessThanOrEqual(22);
  });

  it('estimates pitch from stone centers', () => {
    const centers = [10, 30, 50, 70, 90];
    const pitch = estimatePitchFromCenters(centers, { minPitch: 5 });
    expect(pitch).toBeCloseTo(20, 0);
  });

  it('merges close axis positions', () => {
    expect(mergeClosePositions([10, 11, 30, 31.5, 50], 2)).toEqual([
      10.5,
      30.75,
      50,
    ]);
  });

  it('clusters Hough-like segments into axes', () => {
    const { horizontalYs, verticalXs } = clusterAxisPositions(
      [
        { x1: 0, y1: 10, x2: 100, y2: 11 },
        { x1: 0, y1: 30, x2: 100, y2: 30 },
        { x1: 20, y1: 0, x2: 21, y2: 100 },
        { x1: 40, y1: 0, x2: 40, y2: 100 },
        { x1: 0, y1: 0, x2: 50, y2: 50 }, // diagonal noise
      ],
      { minLength: 20, mergeTol: 3 },
    );
    expect(horizontalYs.length).toBe(2);
    expect(verticalXs.length).toBe(2);
  });

  it('fits an even-spaced axis and full grid', () => {
    const xs = [10, 30, 50, 70];
    const ys = [15, 35, 55, 75];
    const xFit = fitEvenSpacedAxis(xs, 5);
    expect(xFit).not.toBeNull();
    expect(xFit!.coords).toHaveLength(5);
    expect(xFit!.pitch).toBeCloseTo(20, 0);

    const grid = fitGridFromAxes(xs, ys, 5);
    expect(grid).not.toBeNull();
    expect(grid!.xs).toHaveLength(5);
    expect(grid!.ys).toHaveLength(5);
  });

  it('assigns stones onto an inferred grid', () => {
    const centers = [
      { x: 10, y: 10, color: 'black' as const },
      { x: 30, y: 10, color: 'white' as const },
      { x: 10, y: 30, color: 'white' as const },
    ];
    const stones = assignStonesToGrid(centers, 10, 10, 20, 20, 3);
    expect(stones[0]).toBe('black');
    expect(stones[1]).toBe('white');
    expect(stones[3]).toBe('white');
  });

  it('infers grid from stone centers', () => {
    const centers = [];
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        if (x === 1 && y === 1) continue;
        centers.push({ x: 20 + x * 25, y: 30 + y * 25 });
      }
    }
    const grid = inferGridFromStoneCenters(centers, { boardSize: 5 });
    expect(grid).not.toBeNull();
    expect(grid!.pitchX).toBeCloseTo(25, 0);
    expect(grid!.pitchY).toBeCloseTo(25, 0);
    expect(grid!.boardSize).toBe(5);
  });
});

describe('tsumegoVision synthetic', () => {
  function paintCircle(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    cx: number,
    cy: number,
    radius: number,
    rgb: [number, number, number],
  ) {
    for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(height - 1, Math.ceil(cy + radius)); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(width - 1, Math.ceil(cx + radius)); x++) {
        if (Math.hypot(x - cx, y - cy) > radius) continue;
        const i = (y * width + x) * 4;
        data[i] = rgb[0];
        data[i + 1] = rgb[1];
        data[i + 2] = rgb[2];
        data[i + 3] = 255;
      }
    }
  }

  it('recognizes a synthetic 5×5 corner problem', () => {
    const size = 5;
    const width = 320;
    const height = 320;
    const data = new Uint8ClampedArray(width * height * 4);
    // 木紋底
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 210;
      data[i + 1] = 170;
      data[i + 2] = 100;
      data[i + 3] = 255;
    }
    // 左側與上方粗黑框
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < 10; x++) {
        const i = (y * width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 20;
      }
    }
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 20;
      }
    }

    const margin = 40;
    const pitch = (width - 2 * margin) / (size - 1);
    const stonesSpec: Array<{ x: number; y: number; color: 'black' | 'white' }> = [
      { x: 0, y: 0, color: 'black' },
      { x: 2, y: 0, color: 'white' },
      { x: 1, y: 2, color: 'black' },
      { x: 3, y: 3, color: 'white' },
    ];
    for (const s of stonesSpec) {
      const cx = margin + s.x * pitch;
      const cy = margin + s.y * pitch;
      if (s.color === 'black') {
        paintCircle(data, width, height, cx, cy, pitch * 0.38, [15, 15, 15]);
      } else {
        // 白子：亮心 + 暗環
        paintCircle(data, width, height, cx, cy, pitch * 0.42, [40, 40, 40]);
        paintCircle(data, width, height, cx, cy, pitch * 0.34, [245, 245, 245]);
      }
    }

    const image = makeImageData(data, width, height);
    const corner = detectBorderCorner(image);
    expect(corner).toBe('TL');

    const result = recognizeTsumegoFromImageData(image, { expectedBoardSize: 5 });
    expect(result.method).toBe('tsumego-geometry');
    expect(result.boardSize).toBe(5);
    expect(result.stones.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    expect(result.confidence).toBeGreaterThan(0.3);
  });
});
