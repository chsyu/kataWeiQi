/**
 * 盤面 ROI：以區塊投票找木紋／米色區域，避免棋子與格線把連通域切碎。
 */

export type BoardRoi = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

function isWoodish(r: number, g: number, b: number): boolean {
  // 螢幕拍照木紋常偏亮、飽和度較低，條件放寬
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum < 90 || lum > 250) return false;
  if (b > r + 15) return false; // 偏藍背景排除
  if (r < 95 || g < 75) return false;
  // 暖色或「米色灰黃」
  return r - b >= 12 || (r >= 150 && g >= 120 && b <= 180);
}

/**
 * 區塊化木紋投票 → 最大連通區塊外接矩形。
 */
export function findBoardRoi(image: ImageData): BoardRoi | null {
  const { width, height, data } = image;
  const block = Math.max(6, Math.round(Math.min(width, height) / 48));
  const cols = Math.ceil(width / block);
  const rows = Math.ceil(height / block);
  const warm = new Uint8Array(cols * rows);

  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let warmCount = 0;
      let total = 0;
      const xStart = bx * block;
      const yStart = by * block;
      const xEnd = Math.min(width, xStart + block);
      const yEnd = Math.min(height, yStart + block);
      // 區塊內稀疏取樣
      for (let y = yStart; y < yEnd; y += 2) {
        for (let x = xStart; x < xEnd; x += 2) {
          const i = (y * width + x) * 4;
          if (isWoodish(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0)) warmCount += 1;
          total += 1;
        }
      }
      warm[by * cols + bx] = total && warmCount / total >= 0.35 ? 1 : 0;
    }
  }

  // 3x3 閉合：補棋子造成的破洞
  const closed = new Uint8Array(warm.length);
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      let hits = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = by + dy;
          const nx = bx + dx;
          if (ny < 0 || nx < 0 || ny >= rows || nx >= cols) continue;
          hits += warm[ny * cols + nx]!;
        }
      }
      closed[by * cols + bx] = hits >= 3 ? 1 : 0;
    }
  }

  const visited = new Uint8Array(closed.length);
  let bestCells: number[] | null = null;

  for (let start = 0; start < closed.length; start++) {
    if (!closed[start] || visited[start]) continue;
    const stack = [start];
    visited[start] = 1;
    const cells: number[] = [];
    while (stack.length) {
      const idx = stack.pop()!;
      cells.push(idx);
      const bx = idx % cols;
      const by = (idx / cols) | 0;
      for (const [nx, ny] of [
        [bx - 1, by],
        [bx + 1, by],
        [bx, by - 1],
        [bx, by + 1],
      ] as const) {
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx] || !closed[nIdx]) continue;
        visited[nIdx] = 1;
        stack.push(nIdx);
      }
    }
    if (!bestCells || cells.length > bestCells.length) bestCells = cells;
  }

  if (!bestCells || bestCells.length < 4) return null;

  let minBx = cols;
  let maxBx = 0;
  let minBy = rows;
  let maxBy = 0;
  for (const idx of bestCells) {
    const bx = idx % cols;
    const by = (idx / cols) | 0;
    minBx = Math.min(minBx, bx);
    maxBx = Math.max(maxBx, bx);
    minBy = Math.min(minBy, by);
    maxBy = Math.max(maxBy, by);
  }

  let x0 = minBx * block;
  let y0 = minBy * block;
  let x1 = Math.min(width - 1, (maxBx + 1) * block - 1);
  let y1 = Math.min(height - 1, (maxBy + 1) * block - 1);

  // 略內縮，避開座標文字與粗外框
  const insetX = Math.round((x1 - x0) * 0.06);
  const insetY = Math.round((y1 - y0) * 0.06);
  x0 = Math.min(x1 - 8, x0 + insetX);
  y0 = Math.min(y1 - 8, y0 + insetY);
  x1 = Math.max(x0 + 8, x1 - insetX);
  y1 = Math.max(y0 + 8, y1 - insetY);

  const area = (x1 - x0) * (y1 - y0);
  if (area < width * height * 0.015) return null;
  return { x0, y0, x1, y1 };
}

export function cornersFromBoardRoi(
  roi: BoardRoi,
  imageWidth: number,
  imageHeight: number,
): [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] | null {
  if (!(imageWidth > 0) || !(imageHeight > 0)) return null;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return [
    { x: clamp(roi.x0 / imageWidth), y: clamp(roi.y0 / imageHeight) },
    { x: clamp(roi.x1 / imageWidth), y: clamp(roi.y0 / imageHeight) },
    { x: clamp(roi.x1 / imageWidth), y: clamp(roi.y1 / imageHeight) },
    { x: clamp(roi.x0 / imageWidth), y: clamp(roi.y1 / imageHeight) },
  ];
}
