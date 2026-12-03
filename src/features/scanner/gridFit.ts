/**
 * 網格擬合純函式：棋子間距直方圖、線段分群、等距交叉點矩陣。
 * 不依賴 OpenCV / DOM，方便單元測試。
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface FittedGrid {
  /** 長度 boardSize，由左到右的 X 座標 */
  xs: number[];
  /** 長度 boardSize，由上到下的 Y 座標 */
  ys: number[];
  pitchX: number;
  pitchY: number;
}

/** 將數值分桶後找直方圖峰值（回傳桶中心）。 */
export function histogramPeak(
  values: readonly number[],
  binWidth: number,
  minValue = 0,
): number | null {
  if (values.length === 0 || !(binWidth > 0)) return null;
  const counts = new Map<number, number>();
  for (const value of values) {
    if (!Number.isFinite(value) || value < minValue) continue;
    const bin = Math.round(value / binWidth);
    counts.set(bin, (counts.get(bin) ?? 0) + 1);
  }
  let bestBin: number | null = null;
  let bestCount = 0;
  for (const [bin, count] of counts) {
    if (count > bestCount) {
      bestCount = count;
      bestBin = bin;
    }
  }
  return bestBin === null ? null : bestBin * binWidth;
}

/**
 * 由一維座標（中心點投影）估單位間距：相鄰差的直方圖峰值，
 * 再取峰值鄰近差分的中位數以提高穩定度。
 */
export function estimatePitchFromCenters(
  centers: readonly number[],
  options?: { binWidth?: number; minPitch?: number },
): number | null {
  if (centers.length < 2) return null;
  const sorted = [...centers].sort((a, b) => a - b);
  const diffs: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const d = sorted[i]! - sorted[i - 1]!;
    if (d > (options?.minPitch ?? 2)) diffs.push(d);
  }
  if (diffs.length === 0) return null;

  const median = (() => {
    const s = [...diffs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 === 0 ? (s[mid - 1]! + s[mid]!) / 2 : s[mid]!;
  })();
  const binWidth = options?.binWidth ?? Math.max(1, median * 0.08);
  const peak = histogramPeak(diffs, binWidth, options?.minPitch ?? 2);
  const center = peak && peak > 0 ? peak : median;
  // 取峰值附近差分的中位數，避免分桶中心偏移
  const near = diffs.filter((d) => Math.abs(d - center) <= Math.max(binWidth * 2, center * 0.2));
  const pool = near.length >= 2 ? near : diffs;
  const refined = [...pool].sort((a, b) => a - b);
  const mid = Math.floor(refined.length / 2);
  return refined.length % 2 === 0
    ? (refined[mid - 1]! + refined[mid]!) / 2
    : refined[mid]!;
}

/**
 * 將線段依角度分為水平／垂直；水平線取 y 中點、垂直線取 x 中點。
 */
export function clusterAxisPositions(
  segments: readonly LineSegment[],
  options?: {
    angleTolDeg?: number;
    mergeTol?: number;
    minLength?: number;
  },
): { horizontalYs: number[]; verticalXs: number[] } {
  const angleTol = options?.angleTolDeg ?? 15;
  const mergeTol = options?.mergeTol ?? 8;
  const minLength = options?.minLength ?? 20;
  const horiz: number[] = [];
  const vert: number[] = [];

  for (const seg of segments) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy);
    if (len < minLength) continue;
    const angle = (Math.abs(Math.atan2(dy, dx)) * 180) / Math.PI;
    const norm = angle > 90 ? 180 - angle : angle;
    if (norm <= angleTol) {
      horiz.push((seg.y1 + seg.y2) / 2);
    } else if (norm >= 90 - angleTol) {
      vert.push((seg.x1 + seg.x2) / 2);
    }
  }

  return {
    horizontalYs: mergeClosePositions(horiz, mergeTol),
    verticalXs: mergeClosePositions(vert, mergeTol),
  };
}

/** 合併相近一維位置（加權平均）。 */
export function mergeClosePositions(
  values: readonly number[],
  tol: number,
): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const groups: Array<{ sum: number; count: number }> = [];
  for (const v of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(v - last.sum / last.count) <= tol) {
      last.sum += v;
      last.count += 1;
    } else {
      groups.push({ sum: v, count: 1 });
    }
  }
  return groups.map((g) => g.sum / g.count);
}

/**
 * 由稀疏軸位置等距內插／外推成 boardSize 條線。
 */
export function fitEvenSpacedAxis(
  positions: readonly number[],
  boardSize: number,
  options?: { minPitch?: number },
): { coords: number[]; pitch: number } | null {
  if (boardSize < 2) return null;
  const unique = mergeClosePositions(positions, options?.minPitch ?? 2);
  if (unique.length < 2) return null;

  const pitch = estimatePitchFromCenters(unique, {
    minPitch: options?.minPitch ?? 2,
  });
  if (!pitch || pitch <= 0) return null;

  // 將每個位置量化到最近的格線索引，再估原點
  const originCandidates: number[] = [];
  for (const p of unique) {
    // 以最小位置為參考原點候選
    originCandidates.push(p - Math.round((p - unique[0]!) / pitch) * pitch);
  }
  const origin =
    originCandidates.reduce((a, b) => a + b, 0) / originCandidates.length;

  // 找涵蓋所有偵測線的索引範圍，再擴成 boardSize
  let minIdx = Infinity;
  let maxIdx = -Infinity;
  for (const p of unique) {
    const idx = Math.round((p - origin) / pitch);
    minIdx = Math.min(minIdx, idx);
    maxIdx = Math.max(maxIdx, idx);
  }
  if (!Number.isFinite(minIdx) || !Number.isFinite(maxIdx)) return null;

  const span = maxIdx - minIdx;
  let startIdx = minIdx;
  if (span + 1 >= boardSize) {
    // 取中間 boardSize 條
    startIdx = Math.round(minIdx + (span - (boardSize - 1)) / 2);
  } else {
    // 向外對稱擴充
    const need = boardSize - 1 - span;
    startIdx = minIdx - Math.floor(need / 2);
  }

  const coords = Array.from({ length: boardSize }, (_, i) => origin + (startIdx + i) * pitch);
  return { coords, pitch };
}

/** 由水平／垂直線擬合完整交叉點網格。 */
export function fitGridFromAxes(
  verticalXs: readonly number[],
  horizontalYs: readonly number[],
  boardSize: number,
): FittedGrid | null {
  const xFit = fitEvenSpacedAxis(verticalXs, boardSize);
  const yFit = fitEvenSpacedAxis(horizontalYs, boardSize);
  if (!xFit || !yFit) return null;
  return {
    xs: xFit.coords,
    ys: yFit.coords,
    pitchX: xFit.pitch,
    pitchY: yFit.pitch,
  };
}

/** 由棋子中心推相對網格座標（四捨五入到最近格點）。 */
export function assignStonesToGrid(
  centers: ReadonlyArray<Point2D & { color: 'black' | 'white' }>,
  originX: number,
  originY: number,
  pitchX: number,
  pitchY: number,
  boardSize: number,
): Array<'black' | 'white' | null> {
  const stones: Array<'black' | 'white' | null> = Array.from(
    { length: boardSize * boardSize },
    () => null,
  );
  if (!(pitchX > 0) || !(pitchY > 0) || boardSize < 1) return stones;

  for (const c of centers) {
    const gx = Math.round((c.x - originX) / pitchX);
    const gy = Math.round((c.y - originY) / pitchY);
    if (gx < 0 || gy < 0 || gx >= boardSize || gy >= boardSize) continue;
    const idx = gy * boardSize + gx;
    // 後到覆寫前到；實務上同格應只有一子
    stones[idx] = c.color;
  }
  return stones;
}

/**
 * 由棋子中心估網格原點與間距，並推 boardSize（若未指定）。
 */
export function inferGridFromStoneCenters(
  centers: ReadonlyArray<Point2D>,
  options?: { boardSize?: number; minPitch?: number },
): {
  originX: number;
  originY: number;
  pitchX: number;
  pitchY: number;
  boardSize: number;
} | null {
  if (centers.length < 2) return null;
  const xs = centers.map((c) => c.x);
  const ys = centers.map((c) => c.y);
  const pitchX = estimatePitchFromCenters(xs, { minPitch: options?.minPitch ?? 4 });
  const pitchY = estimatePitchFromCenters(ys, { minPitch: options?.minPitch ?? 4 });
  if (!pitchX || !pitchY) return null;

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  // 對齊到最近的網格原點（使 min 落在整數格）
  const originX = minX;
  const originY = minY;
  const cols = Math.round((maxX - minX) / pitchX) + 1;
  const rows = Math.round((maxY - minY) / pitchY) + 1;
  const inferred = Math.max(cols, rows);
  const boardSize = options?.boardSize
    ?? (inferred <= 9 ? 9 : inferred <= 13 ? 13 : Math.min(19, Math.max(inferred, 5)));

  // 將原點微調：使所有棋子到格點殘差最小
  let ox = originX;
  let oy = originY;
  const snapOrigin = (values: number[], pitch: number, start: number) => {
    const offsets = values.map((v) => {
      const k = Math.round((v - start) / pitch);
      return v - k * pitch;
    });
    return offsets.reduce((a, b) => a + b, 0) / offsets.length;
  };
  ox = snapOrigin(xs, pitchX, originX);
  oy = snapOrigin(ys, pitchY, originY);

  return { originX: ox, originY: oy, pitchX, pitchY, boardSize };
}

/** 由 FittedGrid 展開交叉點列表（row-major）。 */
export function intersectionsFromGrid(grid: FittedGrid): Point2D[] {
  const points: Point2D[] = [];
  for (const y of grid.ys) {
    for (const x of grid.xs) {
      points.push({ x, y });
    }
  }
  return points;
}
