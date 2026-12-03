import { describe, expect, it } from 'vitest';
import {
  findBoardRoi,
  findStoneBlobs,
  recognizeTsumegoFromImageData,
} from '../src/features/scanner/tsumegoVision';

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

describe('tsumegoVision stone-first', () => {
  it('finds wood ROI on blue desktop background and stones inside', () => {
    const width = 400;
    const height = 500;
    const data = new Uint8ClampedArray(width * height * 4);
    // 藍紫桌布
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 40;
      data[i + 1] = 60;
      data[i + 2] = 140;
      data[i + 3] = 255;
    }
    // 中央木紋盤
    const bx0 = 100;
    const by0 = 140;
    const bx1 = 300;
    const by1 = 340;
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const i = (y * width + x) * 4;
        data[i] = 210;
        data[i + 1] = 170;
        data[i + 2] = 100;
      }
    }
    const pitch = 28;
    const ox = 120;
    const oy = 160;
    const stones = [
      { x: 0, y: 0, c: 'black' as const },
      { x: 2, y: 0, c: 'white' as const },
      { x: 1, y: 2, c: 'black' as const },
      { x: 3, y: 3, c: 'white' as const },
      { x: 4, y: 1, c: 'black' as const },
    ];
    for (const s of stones) {
      const cx = ox + s.x * pitch;
      const cy = oy + s.y * pitch;
      if (s.c === 'black') {
        paintCircle(data, width, height, cx, cy, 10, [20, 20, 20]);
      } else {
        paintCircle(data, width, height, cx, cy, 10, [245, 245, 245]);
      }
    }

    const image = makeImageData(data, width, height);
    const roi = findBoardRoi(image);
    expect(roi).not.toBeNull();
    expect(roi!.x0).toBeLessThan(120);
    expect(roi!.x1).toBeGreaterThan(280);

    const blobs = findStoneBlobs(image, roi);
    expect(blobs.length).toBeGreaterThanOrEqual(3);

    const result = recognizeTsumegoFromImageData(image, {
      expectedBoardSize: 9,
      expectedCorner: 'TL',
    });
    expect(result.stones.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    expect(result.corners).not.toBeNull();
    // 網格應落在中央盤面附近，而非整張圖（約 6% 邊距外框）
    const xs = result.corners!.map((c) => c.x);
    const ys = result.corners!.map((c) => c.y);
    expect(Math.min(...xs)).toBeGreaterThan(0.12);
    expect(Math.max(...xs)).toBeLessThan(0.9);
    expect(Math.min(...ys)).toBeGreaterThan(0.12);
    expect(Math.max(...ys)).toBeLessThan(0.9);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.7);
  });
});
