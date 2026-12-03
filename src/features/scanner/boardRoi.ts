/**
 * 盤面 ROI：以區塊投票找木紋／米色區域，避免棋子與格線把連通域切碎。
 * 多候選時偏好畫面中心、近似方形、面積合理者（避免整圖／邊角雜訊）。
 */

export type BoardRoi = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

function isWoodish(r: number, g: number, b: number): boolean {
  // 螢幕拍照木紋常偏亮、飽和度較低；實體盤也可能偏暗
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum < 70 || lum > 252) return false;
  if (b > r + 20) return false; // 偏藍背景排除
  if (r < 80 || g < 60) return false;
  // 暖色、米色灰黃，或螢幕上偏洗白的木紋
  return r - b >= 8 || (r >= 140 && g >= 110 && b <= 200) || (lum >= 160 && r >= g && g >= b - 5);
}

function scoreRoiCandidate(
  cellCount: number,
  minBx: number,
  maxBx: number,
  minBy: number,
  maxBy: number,
  cols: number,
  rows: number,
): number {
  const bw = maxBx - minBx + 1;
  const bh = maxBy - minBy + 1;
  if (bw < 2 || bh < 2) return -Infinity;

  const aspect = Math.max(bw, bh) / Math.min(bw, bh);
  // 棋盤接近方形；過扁／過長降分
  const squareScore = aspect <= 1.35 ? 1 : aspect <= 1.7 ? 0.55 : 0.15;

  const cx = (minBx + maxBx) / 2;
  const cy = (minBy + maxBy) / 2;
  const imgCx = (cols - 1) / 2;
  const imgCy = (rows - 1) / 2;
  const distNorm =
    Math.hypot(cx - imgCx, cy - imgCy) / Math.max(1, Math.hypot(imgCx, imgCy));
  const centerScore = 1 - Math.min(1, distNorm);

  const areaFrac = (bw * bh) / Math.max(1, cols * rows);
  // 太小（雜訊）或幾乎整圖（假大框）都扣分
  let areaScore = 1;
  if (areaFrac < 0.04) areaScore = 0.2;
  else if (areaFrac < 0.08) areaScore = 0.55;
  else if (areaFrac > 0.92) areaScore = 0.1;
  else if (areaFrac > 0.8) areaScore = 0.45;

  const fill = cellCount / Math.max(1, bw * bh);
  const fillScore = fill >= 0.35 ? 1 : fill >= 0.2 ? 0.6 : 0.25;

  return (
    cellCount * 0.35
    + squareScore * 80
    + centerScore * 70
    + areaScore * 60
    + fillScore * 40
  );
}

/**
 * 區塊化木紋投票 → 最佳連通區塊外接矩形（中心／方形優先）。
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
  let bestScore = -Infinity;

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
    if (cells.length < 4) continue;

    let minBx = cols;
    let maxBx = 0;
    let minBy = rows;
    let maxBy = 0;
    for (const idx of cells) {
      const bx = idx % cols;
      const by = (idx / cols) | 0;
      minBx = Math.min(minBx, bx);
      maxBx = Math.max(maxBx, bx);
      minBy = Math.min(minBy, by);
      maxBy = Math.max(maxBy, by);
    }
    const score = scoreRoiCandidate(cells.length, minBx, maxBx, minBy, maxBy, cols, rows);
    if (score > bestScore) {
      bestScore = score;
      bestCells = cells;
    }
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

  // 略內縮，避開座標文字與粗外框（過小會吃到框線，過大會切掉邊子）
  const insetX = Math.round((x1 - x0) * 0.03);
  const insetY = Math.round((y1 - y0) * 0.03);
  x0 = Math.min(x1 - 8, x0 + insetX);
  y0 = Math.min(y1 - 8, y0 + insetY);
  x1 = Math.max(x0 + 8, x1 - insetX);
  y1 = Math.max(y0 + 8, y1 - insetY);

  const area = (x1 - x0) * (y1 - y0);
  if (area < width * height * 0.015) return null;
  // 幾乎整張圖的暖色（常見於失敗回退）視為無效，交給上游其他路徑
  if (area > width * height * 0.9) return null;
  const rw = x1 - x0;
  const rh = y1 - y0;
  const aspect = Math.max(rw, rh) / Math.max(1, Math.min(rw, rh));
  if (aspect > 2.2) return null;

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
