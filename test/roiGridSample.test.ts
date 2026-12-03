import { describe, expect, it } from 'vitest';
import { estimateWoodLuminance, sampleStonesOnRoiGrid } from '../src/features/scanner/roiGridSample';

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

describe('estimateWoodLuminance', () => {
  it('ignores extreme dark/bright samples when estimating wood', () => {
    // 多數木紋 ~180，夾雜黑子與白子
    const samples = [
      ...Array.from({ length: 40 }, () => 180),
      ...Array.from({ length: 10 }, () => 30),
      ...Array.from({ length: 10 }, () => 240),
    ];
    const wood = estimateWoodLuminance(samples);
    expect(wood).toBeGreaterThan(150);
    expect(wood).toBeLessThan(210);
  });
});

describe('sampleStonesOnRoiGrid', () => {
  it('detects most stones on a dense 9×9 wood board', () => {
    const size = 360;
    const boardSize = 9;
    const data = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 200;
      data[i + 1] = 165;
      data[i + 2] = 110;
      data[i + 3] = 255;
    }
    const margin = Math.round(size * 0.12);
    const inner = size - margin * 2;
    const pitch = inner / (boardSize - 1);
    const placed: Array<[number, number, 'black' | 'white']> = [];
    for (let gy = 0; gy < boardSize; gy++) {
      for (let gx = 0; gx < boardSize; gx++) {
        if ((gx + gy) % 2 === 0) continue; // 約半盤有子
        const color: 'black' | 'white' = (gx + gy) % 4 === 1 ? 'black' : 'white';
        placed.push([gx, gy, color]);
        const cx = Math.round(margin + gx * pitch);
        const cy = Math.round(margin + gy * pitch);
        const r = Math.max(3, Math.round(pitch * 0.34));
        for (let y = cy - r; y <= cy + r; y++) {
          for (let x = cx - r; x <= cx + r; x++) {
            if (x < 0 || y < 0 || x >= size || y >= size) continue;
            if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
            const i = (y * size + x) * 4;
            if (color === 'black') {
              data[i] = 25;
              data[i + 1] = 25;
              data[i + 2] = 25;
            } else {
              data[i] = 240;
              data[i + 1] = 240;
              data[i + 2] = 240;
            }
          }
        }
      }
    }

    const image = makeImageData(data, size, size);
    const roi = {
      x0: margin,
      y0: margin,
      x1: size - margin,
      y1: size - margin,
    };
    const result = sampleStonesOnRoiGrid(image, roi, boardSize, 'center');
    const filled = result.stones.filter(Boolean).length;
    // 應抓到大多數放置的子（允許少量邊緣誤差）
    expect(filled).toBeGreaterThanOrEqual(Math.floor(placed.length * 0.75));
  });
});
