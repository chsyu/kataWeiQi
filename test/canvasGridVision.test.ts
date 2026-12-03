import { describe, expect, it } from 'vitest';
import { recognizeCanvasFullBoardFromImageData } from '../src/features/scanner/canvasGridVision';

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

function makeWoodBoardWithStones(
  size: number,
  boardSize: number,
  stoneCells: Array<[number, number, 'black' | 'white']>,
): ImageData {
  const data = new Uint8ClampedArray(size * size * 4);
  // 暖色木紋背景
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 210;
    data[i + 1] = 175;
    data[i + 2] = 120;
    data[i + 3] = 255;
  }
  const margin = Math.round(size * 0.12);
  const inner = size - margin * 2;
  const pitch = inner / (boardSize - 1);
  const paint = (gx: number, gy: number, color: 'black' | 'white') => {
    const cx = Math.round(margin + gx * pitch);
    const cy = Math.round(margin + gy * pitch);
    const r = Math.max(3, Math.round(pitch * 0.35));
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
        const i = (y * size + x) * 4;
        if (color === 'black') {
          data[i] = 20;
          data[i + 1] = 20;
          data[i + 2] = 20;
        } else {
          data[i] = 245;
          data[i + 1] = 245;
          data[i + 2] = 245;
        }
      }
    }
  };
  for (const [gx, gy, color] of stoneCells) paint(gx, gy, color);
  return makeImageData(data, size, size);
}

describe('recognizeCanvasFullBoardFromImageData', () => {
  it('returns axis-aligned rectangular corners for a 9×9 board', () => {
    const image = makeWoodBoardWithStones(360, 9, [
      [0, 0, 'black'],
      [2, 1, 'white'],
      [4, 4, 'black'],
      [8, 8, 'white'],
      [1, 7, 'black'],
      [7, 2, 'white'],
    ]);
    const result = recognizeCanvasFullBoardFromImageData(image, 9);
    expect(result.corners).not.toBeNull();
    expect(result.stones.length).toBe(81);
    const [tl, tr, br, bl] = result.corners!;
    // 軸對齊：上下邊 y 相同、左右邊 x 相同
    expect(Math.abs(tl.y - tr.y)).toBeLessThan(1e-6);
    expect(Math.abs(bl.y - br.y)).toBeLessThan(1e-6);
    expect(Math.abs(tl.x - bl.x)).toBeLessThan(1e-6);
    expect(Math.abs(tr.x - br.x)).toBeLessThan(1e-6);
    expect(result.stones.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(['stones', 'roi']).toContain(result.stage);
  });
});
