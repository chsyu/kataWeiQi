/**
 * 通道 B：全盤 OpenCV.js 網格擬合辨識。
 * 灰階 → 模糊 → Canny → HoughLinesP → 軸線分群 → 等距交叉點 → HSV/亮度判子。
 */

import {
  clusterAxisPositions,
  fitGridFromAxes,
  intersectionsFromGrid,
  type FittedGrid,
  type LineSegment,
} from './gridFit';
import { loadOpenCv, type OpenCvModule } from './opencvLoader';
import type { BoardVisionResult, FullBoardVisionOptions, StoneColor } from './types';

function cornersFromFittedGrid(
  grid: FittedGrid,
  imageWidth: number,
  imageHeight: number,
): BoardVisionResult['corners'] {
  if (!(imageWidth > 0) || !(imageHeight > 0)) return null;
  const last = grid.xs.length - 1;
  if (last < 1 || grid.ys.length !== grid.xs.length) return null;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return [
    { x: clamp(grid.xs[0]! / imageWidth), y: clamp(grid.ys[0]! / imageHeight) },
    { x: clamp(grid.xs[last]! / imageWidth), y: clamp(grid.ys[0]! / imageHeight) },
    { x: clamp(grid.xs[last]! / imageWidth), y: clamp(grid.ys[last]! / imageHeight) },
    { x: clamp(grid.xs[0]! / imageWidth), y: clamp(grid.ys[last]! / imageHeight) },
  ];
}

function deleteMats(...mats: Array<{ delete: () => void } | null | undefined>) {
  for (const mat of mats) {
    try {
      mat?.delete();
    } catch {
      // 忽略重複釋放
    }
  }
}

function imageDataToRgbaMat(cv: OpenCvModule, image: ImageData) {
  const mat = new cv.Mat(image.height, image.width, cv.CV_8UC4);
  mat.data.set(image.data);
  return mat;
}

function extractHoughSegments(cv: OpenCvModule, edgeMat: { cols: number; rows: number }): LineSegment[] {
  const lines = new cv.Mat();
  try {
    const minLen = Math.max(30, Math.min(edgeMat.cols, edgeMat.rows) * 0.12);
    cv.HoughLinesP(edgeMat, lines, 1, Math.PI / 180, 60, minLen, 12);
    const segments: LineSegment[] = [];
    for (let i = 0; i < lines.rows; i++) {
      segments.push({
        x1: lines.intAt(i, 0),
        y1: lines.intAt(i, 1),
        x2: lines.intAt(i, 2),
        y2: lines.intAt(i, 3),
      });
    }
    return segments;
  } finally {
    lines.delete();
  }
}

/**
 * 在交叉點圓域取 HSV 中位數判黑／白／空。
 * 明度極低 → 黑；明度極高且低飽和 → 白；其餘空。
 */
function classifyIntersections(
  cv: OpenCvModule,
  rgba: { cols: number; rows: number },
  xs: number[],
  ys: number[],
  pitch: number,
): StoneColor[] {
  const rgb = new cv.Mat();
  const hsv = new cv.Mat();
  try {
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);
    cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    const radius = Math.max(2, Math.round(pitch * 0.35));
    const stones: StoneColor[] = [];

    for (const y of ys) {
      for (const x of xs) {
        const values: number[] = [];
        const sats: number[] = [];
        const x0 = Math.max(0, Math.floor(x - radius));
        const x1 = Math.min(hsv.cols - 1, Math.ceil(x + radius));
        const y0 = Math.max(0, Math.floor(y - radius));
        const y1 = Math.min(hsv.rows - 1, Math.ceil(y + radius));
        const r2 = radius * radius;
        for (let py = y0; py <= y1; py++) {
          for (let px = x0; px <= x1; px++) {
            const dx = px - x;
            const dy = py - y;
            if (dx * dx + dy * dy > r2) continue;
            const s = hsv.ucharAt(py, px * 3 + 1);
            const v = hsv.ucharAt(py, px * 3 + 2);
            sats.push(s);
            values.push(v);
          }
        }
        if (values.length === 0) {
          stones.push(null);
          continue;
        }
        values.sort((a, b) => a - b);
        sats.sort((a, b) => a - b);
        const medianV = values[Math.floor(values.length / 2)]!;
        const medianS = sats[Math.floor(sats.length / 2)]!;

        if (medianV < 70) {
          stones.push('black');
        } else if (medianV > 175 && medianS < 70) {
          stones.push('white');
        } else {
          stones.push(null);
        }
      }
    }
    return stones;
  } finally {
    deleteMats(rgb, hsv);
  }
}

function recognizeWithCv(
  cv: OpenCvModule,
  image: ImageData,
  boardSize: 9 | 13 | 19,
): BoardVisionResult {
  const src = imageDataToRgbaMat(cv, image);
  const gray = new cv.Mat();
  const blur = new cv.Mat();
  const edges = new cv.Mat();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    cv.Canny(blur, edges, 50, 140);

    const segments = extractHoughSegments(cv, edges);
    const mergeTol = Math.max(4, Math.min(image.width, image.height) * 0.008);
    const { horizontalYs, verticalXs } = clusterAxisPositions(segments, {
      minLength: Math.max(24, Math.min(image.width, image.height) * 0.08),
      mergeTol,
    });

    const grid = fitGridFromAxes(verticalXs, horizontalYs, boardSize);
    if (!grid) {
      return {
        boardSize,
        stones: Array.from({ length: boardSize * boardSize }, () => null),
        confidence: 0,
        method: 'opencv-grid',
      };
    }

    const corners = cornersFromFittedGrid(grid, image.width, image.height);
    const inBounds = grid.xs.every((x) => x >= 0 && x < image.width)
      && grid.ys.every((y) => y >= 0 && y < image.height);
    if (!inBounds) {
      return {
        boardSize,
        stones: Array.from({ length: boardSize * boardSize }, () => null),
        confidence: 0.05,
        method: 'opencv-grid',
        intersections: intersectionsFromGrid(grid),
        corners,
      };
    }

    const pitch = (grid.pitchX + grid.pitchY) / 2;
    const stones = classifyIntersections(cv, src, grid.xs, grid.ys, pitch);
    const filled = stones.filter(Boolean).length;
    const lineScore = Math.min(1, (horizontalYs.length + verticalXs.length) / (boardSize * 1.2));
    const confidence = Math.min(1, 0.25 + lineScore * 0.4 + Math.min(filled, 40) * 0.01);

    return {
      boardSize,
      stones,
      intersections: intersectionsFromGrid(grid),
      confidence,
      method: 'opencv-grid',
      corners,
    };
  } finally {
    deleteMats(src, gray, blur, edges);
  }
}

/**
 * 從 ImageData 辨識全盤（動態載入 OpenCV）。
 */
export async function recognizeFullBoardFromImageData(
  image: ImageData,
  opts: FullBoardVisionOptions,
): Promise<BoardVisionResult> {
  const cv = await loadOpenCv(opts.loadTimeoutMs ?? 8000);
  return recognizeWithCv(cv, image, opts.boardSize);
}

export async function recognizeFullBoardFromImageUrl(
  url: string,
  opts: FullBoardVisionOptions,
): Promise<BoardVisionResult> {
  const { loadImageDataFromUrl } = await import('./imageData');
  // 手機上再降採樣，避免 Canny/Hough 卡死主執行緒
  const image = await loadImageDataFromUrl(url, { maxSide: opts.maxSide ?? 960 });
  return recognizeFullBoardFromImageData(image, opts);
}
