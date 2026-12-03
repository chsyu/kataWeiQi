/**
 * 由盤面幾何推斷標準棋盤路數（9／13／19）。
 */

export type StandardFullBoardSize = 9 | 13 | 19;

const STANDARD_SIZES: StandardFullBoardSize[] = [9, 13, 19];

/** 將估計格線數吸附到最近的 9／13／19。 */
export function snapToStandardBoardSize(estimatedLines: number): StandardFullBoardSize {
  if (!(estimatedLines > 0) || !Number.isFinite(estimatedLines)) return 19;
  let best: StandardFullBoardSize = 19;
  let bestDist = Infinity;
  for (const size of STANDARD_SIZES) {
    const d = Math.abs(size - estimatedLines);
    if (d < bestDist) {
      best = size;
      bestDist = d;
    }
  }
  return best;
}

/**
 * 由 ROI 邊長與棋子／格距推斷路數。
 * lines ≈ span / pitch + 1
 */
export function inferBoardSizeFromPitch(
  roiWidth: number,
  roiHeight: number,
  pitchX: number,
  pitchY: number,
): StandardFullBoardSize | null {
  if (!(roiWidth > 0) || !(roiHeight > 0)) return null;
  if (!(pitchX > 0) || !(pitchY > 0)) return null;
  const linesX = roiWidth / pitchX + 1;
  const linesY = roiHeight / pitchY + 1;
  const estimated = (linesX + linesY) / 2;
  // 太不合理任何標準尺寸時回 null，避免亂吸
  const snapped = snapToStandardBoardSize(estimated);
  if (Math.abs(snapped - estimated) > 2.5) return null;
  return snapped;
}

/**
 * 由棋子索引跨度（max−min）推斷：跨度+1 約為可見路數。
 */
export function inferBoardSizeFromStoneSpan(spanX: number, spanY: number): StandardFullBoardSize {
  const lines = Math.max(spanX, spanY) + 1;
  return snapToStandardBoardSize(lines);
}
