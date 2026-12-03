import { describe, expect, it } from 'vitest';
import { sampleStonesOnCornerFractions } from '../src/features/scanner/cornerStoneSample';
import type { CornerFractions } from '../src/utils/photoBoardCorners';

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

describe('cornerStoneSample', () => {
  it('classifies solid stones on a perspective square and ignores empty wood', () => {
    const w = 400;
    const h = 400;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      data[o] = 200;
      data[o + 1] = 170;
      data[o + 2] = 110;
      data[o + 3] = 255;
    }

    const margin = 40;
    const size = 9;
    const pitch = (w - margin * 2) / (size - 1);
    const paint = (gx: number, gy: number, black: boolean) => {
      const cx = margin + gx * pitch;
      const cy = margin + gy * pitch;
      const r = pitch * 0.32;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const o = (y * w + x) * 4;
          const v = black ? 25 : 240;
          data[o] = v;
          data[o + 1] = v;
          data[o + 2] = v;
        }
      }
    };
    paint(2, 2, true);
    paint(4, 4, false);
    paint(6, 3, true);

    // 外框細線：不應被當成黑子
    for (let x = margin; x <= w - margin; x++) {
      const o = (margin * w + x) * 4;
      data[o] = 30;
      data[o + 1] = 30;
      data[o + 2] = 30;
    }

    const corners: CornerFractions = [
      { x: margin / w, y: margin / h },
      { x: (w - margin) / w, y: margin / h },
      { x: (w - margin) / w, y: (h - margin) / h },
      { x: margin / w, y: (h - margin) / h },
    ];
    const image = makeImageData(data, w, h);
    const stones = sampleStonesOnCornerFractions(image, corners, size);
    expect(stones[2 * size + 2]).toBe('black');
    expect(stones[4 * size + 4]).toBe('white');
    expect(stones[3 * size + 6]).toBe('black');
    // 多數空點應為 null（允許外框線附近少數誤判，但不應整列變黑）
    const topRowBlacks = stones.slice(0, size).filter((s) => s === 'black').length;
    expect(topRowBlacks).toBeLessThanOrEqual(2);
  });
});
