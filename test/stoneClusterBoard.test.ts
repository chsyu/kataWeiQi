import { describe, expect, it } from 'vitest';
import { recognizeStoneClusterBoardFromImageData } from '../src/features/scanner/stoneClusterBoard';
import { isAutoLockCornerQualityOk, isNearFullFrameCorners } from '../src/features/scanner/cornerQuality';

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

/** 淺木紋底 + 規則黑白圓點（模擬 9 路有子） */
function makeSyntheticBoard(size: number): ImageData {
  const w = 360;
  const h = 360;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    data[o] = 210;
    data[o + 1] = 180;
    data[o + 2] = 120;
    data[o + 3] = 255;
  }
  const margin = 40;
  const pitch = (w - margin * 2) / (size - 1);
  const paintStone = (cx: number, cy: number, black: boolean) => {
    const r = Math.max(4, pitch * 0.32);
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const o = (y * w + x) * 4;
        const v = black ? 20 : 235;
        data[o] = v;
        data[o + 1] = v;
        data[o + 2] = v;
      }
    }
  };
  // 散佈足夠多的子讓格距可估
  for (let gy = 0; gy < size; gy += 2) {
    for (let gx = 0; gx < size; gx += 2) {
      paintStone(margin + gx * pitch, margin + gy * pitch, (gx + gy) % 4 === 0);
    }
  }
  return makeImageData(data, w, h);
}

describe('stoneClusterBoard', () => {
  it('locks from seed points without near-full-frame corners', () => {
    const image = makeSyntheticBoard(9);
    const margin = 40;
    const pitch = (360 - margin * 2) / 8;
    const seeds = [];
    for (let gy = 0; gy < 9; gy += 2) {
      for (let gx = 0; gx < 9; gx += 2) {
        seeds.push({
          x: margin + gx * pitch,
          y: margin + gy * pitch,
          color: ((gx + gy) % 4 === 0 ? 'black' : 'white') as 'black' | 'white',
        });
      }
    }
    const result = recognizeStoneClusterBoardFromImageData(image, 9, { seedPoints: seeds });
    expect(result.stage).toBe('stones');
    expect(result.corners).not.toBeNull();
    expect(isAutoLockCornerQualityOk(result.corners)).toBe(true);
    expect(isNearFullFrameCorners(result.corners)).toBe(false);
    expect(result.stones.filter(Boolean).length).toBeGreaterThanOrEqual(2);
  });

  it('returns empty when too few seed points', () => {
    const w = 100;
    const h = 100;
    const data = new Uint8ClampedArray(w * h * 4).fill(200);
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    const image = makeImageData(data, w, h);
    const result = recognizeStoneClusterBoardFromImageData(image, 19, {
      seedPoints: [{ x: 0.5, y: 0.5, color: 'black' }],
    });
    expect(result.stage).toBe('empty');
    expect(result.corners).toBeNull();
  });
});
