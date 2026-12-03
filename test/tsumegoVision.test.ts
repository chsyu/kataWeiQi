import { describe, expect, it } from 'vitest';
import { findBoardRoi } from '../src/features/scanner/boardRoi';
import { sampleStonesOnRoiGrid } from '../src/features/scanner/roiGridSample';
import {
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

/** 模擬「藍桌布 + 中央木紋題圖」螢幕拍照 */
function makeScreenTsumegoPhoto() {
  const width = 400;
  const height = 520;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 35;
    data[i + 1] = 45;
    data[i + 2] = 120;
    data[i + 3] = 255;
  }
  // 偏右上的木紋題圖（模擬右上角死活）
  const bx0 = 140;
  const by0 = 80;
  const bx1 = 340;
  const by1 = 280;
  for (let y = by0; y <= by1; y++) {
    for (let x = bx0; x <= bx1; x++) {
      const i = (y * width + x) * 4;
      data[i] = 215;
      data[i + 1] = 175;
      data[i + 2] = 105;
    }
  }
  const pitch = 28;
  const ox = 155;
  const oy = 95;
  const stones = [
    { x: 0, y: 0, c: 'black' as const },
    { x: 2, y: 0, c: 'white' as const },
    { x: 1, y: 2, c: 'black' as const },
    { x: 3, y: 3, c: 'white' as const },
    { x: 4, y: 1, c: 'black' as const },
    { x: 5, y: 4, c: 'white' as const },
    { x: 2, y: 5, c: 'black' as const },
  ];
  for (const s of stones) {
    const cx = ox + s.x * pitch;
    const cy = oy + s.y * pitch;
    if (s.c === 'black') paintCircle(data, width, height, cx, cy, 9, [18, 18, 18]);
    else paintCircle(data, width, height, cx, cy, 9, [248, 248, 248]);
  }
  return { image: makeImageData(data, width, height), width, height, bx0, by0, bx1, by1 };
}

describe('tsumegoVision stone-first', () => {
  it('finds wood ROI on blue desktop via block voting', () => {
    const { image, bx0, by0, bx1, by1 } = makeScreenTsumegoPhoto();
    const roi = findBoardRoi(image);
    expect(roi).not.toBeNull();
    expect(roi!.x0).toBeLessThan(bx0 + 40);
    expect(roi!.x1).toBeGreaterThan(bx1 - 40);
    expect(roi!.y0).toBeLessThan(by0 + 40);
    expect(roi!.y1).toBeGreaterThan(by1 - 40);
  });

  it('samples stones on ROI grid when board is axis-aligned', () => {
    const { image } = makeScreenTsumegoPhoto();
    const roi = findBoardRoi(image)!;
    const sampled = sampleStonesOnRoiGrid(image, roi, 9, 'TR');
    // 均勻網格不一定對準子心，但應能抓到部分黑／白
    expect(sampled.stones.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(sampled.corners).not.toBeNull();
  });

  it('recognizes stones and keeps grid near the board region', () => {
    const { image } = makeScreenTsumegoPhoto();
    const result = recognizeTsumegoFromImageData(image, {
      expectedBoardSize: 9,
      expectedCorner: 'TR',
    });
    expect(result.stones.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    expect(result.corners).not.toBeNull();
    const xs = result.corners!.map((c) => c.x);
    const ys = result.corners!.map((c) => c.y);
    // 題圖在右上：網格應落在畫面右／上側一帶，而非整張大外框
    expect(Math.min(...xs)).toBeGreaterThan(0.15);
    expect(Math.max(...ys)).toBeLessThan(0.8);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.75);
  });
});
