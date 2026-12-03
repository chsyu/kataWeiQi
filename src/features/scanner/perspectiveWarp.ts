/**
 * 四點透視變換（DLT homography + 反投影雙線性採樣）。
 * 行為對齊常見棋盤辨識管線：外框角點 → 正方形拉正圖。
 */

export type WarpPoint = { x: number; y: number };

export type WarpCorners = [WarpPoint, WarpPoint, WarpPoint, WarpPoint];

export type WarpedImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

const DEFAULT_WARP_SIZE = 800;
const DEFAULT_WARP_MARGIN = 0.08;
const DEFAULT_GRID_INSET = 0.06;

function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row]![col]!) > Math.abs(M[maxRow]![col]!)) maxRow = row;
    }
    [M[col], M[maxRow]] = [M[maxRow]!, M[col]!];
    if (Math.abs(M[col]![col]!) < 1e-12) return null;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const f = M[row]![col]! / M[col]![col]!;
      for (let k = col; k <= n; k++) M[row]![k]! -= f * M[col]![k]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

/** 3×3 單應性（row-major 9 元素，h8=1），src[i] → dst[i]。 */
export function computeHomography(
  src: WarpCorners,
  dst: WarpCorners,
): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const sx = src[i]!.x;
    const sy = src[i]!.y;
    const dx = dst[i]!.x;
    const dy = dst[i]!.y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }
  const h = solveLinear8(A, b);
  if (!h) return null;
  return [...h, 1];
}

export function applyHomography(H: number[], x: number, y: number): WarpPoint {
  const w = H[6]! * x + H[7]! * y + H[8]!;
  if (Math.abs(w) < 1e-10) return { x, y };
  return {
    x: (H[0]! * x + H[1]! * y + H[2]!) / w,
    y: (H[3]! * x + H[4]! * y + H[5]!) / w,
  };
}

export function invertMatrix3(m: number[]): number[] | null {
  const det =
    m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!)
    - m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!)
    + m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  return [
    (m[4]! * m[8]! - m[5]! * m[7]!) * inv,
    (m[2]! * m[7]! - m[1]! * m[8]!) * inv,
    (m[1]! * m[5]! - m[2]! * m[4]!) * inv,
    (m[5]! * m[6]! - m[3]! * m[8]!) * inv,
    (m[0]! * m[8]! - m[2]! * m[6]!) * inv,
    (m[2]! * m[3]! - m[0]! * m[5]!) * inv,
    (m[3]! * m[7]! - m[4]! * m[6]!) * inv,
    (m[1]! * m[6]! - m[0]! * m[7]!) * inv,
    (m[0]! * m[4]! - m[1]! * m[3]!) * inv,
  ];
}

/** 分數角點（0–1）→ 像素角點。 */
export function fractionsToPixelCorners(
  corners: readonly [WarpPoint, WarpPoint, WarpPoint, WarpPoint],
  width: number,
  height: number,
): WarpCorners {
  return [
    { x: corners[0].x * (width - 1), y: corners[0].y * (height - 1) },
    { x: corners[1].x * (width - 1), y: corners[1].y * (height - 1) },
    { x: corners[2].x * (width - 1), y: corners[2].y * (height - 1) },
    { x: corners[3].x * (width - 1), y: corners[3].y * (height - 1) },
  ];
}

/** 扭曲輸出上預設網格四角（約 6% inset）。 */
export function estimateGridInWarped(size: number, inset = DEFAULT_GRID_INSET): WarpCorners {
  const m = size * inset;
  return [
    { x: m, y: m },
    { x: size - m, y: m },
    { x: size - m, y: size - m },
    { x: m, y: size - m },
  ];
}

/** 外框角點映射的 inset 目標四角（約 8% margin）。 */
export function insetWarpDestination(outSize: number, margin = DEFAULT_WARP_MARGIN): WarpCorners {
  const m = Math.round(outSize * margin);
  return [
    { x: m, y: m },
    { x: outSize - 1 - m, y: m },
    { x: outSize - 1 - m, y: outSize - 1 - m },
    { x: m, y: outSize - 1 - m },
  ];
}

/**
 * 將影像四角拉成正方形。dstCorners 省略時對齊輸出外框。
 */
export function warpPerspective(
  image: ImageData,
  corners: WarpCorners,
  outSize = DEFAULT_WARP_SIZE,
  dstCorners?: WarpCorners,
): WarpedImage {
  const { data, width, height } = image;
  const dst = dstCorners ?? [
    { x: 0, y: 0 },
    { x: outSize - 1, y: 0 },
    { x: outSize - 1, y: outSize - 1 },
    { x: 0, y: outSize - 1 },
  ];

  const H = computeHomography(corners, dst);
  const Hinv = H ? invertMatrix3(H) : null;
  const outData = new Uint8ClampedArray(outSize * outSize * 4);

  for (let oy = 0; oy < outSize; oy++) {
    for (let ox = 0; ox < outSize; ox++) {
      let sx: number;
      let sy: number;
      if (Hinv) {
        const mapped = applyHomography(Hinv, ox, oy);
        sx = mapped.x;
        sy = mapped.y;
      } else {
        sx = (ox / Math.max(1, outSize - 1)) * (width - 1);
        sy = (oy / Math.max(1, outSize - 1)) * (height - 1);
      }

      const outIdx = (oy * outSize + ox) * 4;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = x0 + 1;
      const y1 = y0 + 1;
      const dx = sx - x0;
      const dy = sy - y0;

      if (x0 < 0 || y0 < 0 || x1 >= width || y1 >= height) {
        const cx = Math.max(0, Math.min(width - 1, Math.round(sx)));
        const cy = Math.max(0, Math.min(height - 1, Math.round(sy)));
        const si = (cy * width + cx) * 4;
        outData[outIdx] = data[si] ?? 0;
        outData[outIdx + 1] = data[si + 1] ?? 0;
        outData[outIdx + 2] = data[si + 2] ?? 0;
        outData[outIdx + 3] = 255;
        continue;
      }

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;
      for (let c = 0; c < 3; c++) {
        outData[outIdx + c] = Math.round(
          (data[i00 + c] ?? 0) * (1 - dx) * (1 - dy)
            + (data[i10 + c] ?? 0) * dx * (1 - dy)
            + (data[i01 + c] ?? 0) * (1 - dx) * dy
            + (data[i11 + c] ?? 0) * dx * dy,
        );
      }
      outData[outIdx + 3] = 255;
    }
  }

  return { data: outData, width: outSize, height: outSize };
}

/** 從原圖分數角點產生拉正圖（含 8% inset 目標）。 */
export function warpBoardFromCornerFractions(
  image: ImageData,
  cornerFractions: readonly [WarpPoint, WarpPoint, WarpPoint, WarpPoint],
  outSize = DEFAULT_WARP_SIZE,
): { warped: WarpedImage; gridCorners: WarpCorners; boardDst: WarpCorners } {
  const pixelCorners = fractionsToPixelCorners(cornerFractions, image.width, image.height);
  const boardDst = insetWarpDestination(outSize);
  const warped = warpPerspective(image, pixelCorners, outSize, boardDst);
  // 外框已映射到 boardDst；交叉點網格再微縮 6%（相對整張拉正圖）
  const gridCorners = estimateGridInWarped(outSize);
  return { warped, gridCorners, boardDst };
}

export const WARP_DEFAULT_SIZE = DEFAULT_WARP_SIZE;
export const WARP_DEFAULT_MARGIN = DEFAULT_WARP_MARGIN;
export const WARP_DEFAULT_GRID_INSET = DEFAULT_GRID_INSET;
