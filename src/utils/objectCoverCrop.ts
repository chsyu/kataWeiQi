/**
 * 計算 CSS object-cover 在預覽框內對應的來源裁切矩形（與畫面所見一致）。
 */

export type SourceCropRect = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

/**
 * video 原始尺寸 → 預覽框 object-cover 時，實際可見的來源區域。
 */
export function getObjectCoverSourceRect(
  sourceWidth: number,
  sourceHeight: number,
  viewWidth: number,
  viewHeight: number,
): SourceCropRect {
  const sw0 = Math.max(1, sourceWidth);
  const sh0 = Math.max(1, sourceHeight);
  const vw = Math.max(1, viewWidth);
  const vh = Math.max(1, viewHeight);
  const sourceAspect = sw0 / sh0;
  const viewAspect = vw / vh;

  if (sourceAspect > viewAspect) {
    // 來源較寬：左右裁切
    const sh = sh0;
    const sw = sh0 * viewAspect;
    return {
      sx: (sw0 - sw) / 2,
      sy: 0,
      sw,
      sh,
    };
  }

  // 來源較高／同比例：上下裁切
  const sw = sw0;
  const sh = sw0 / viewAspect;
  return {
    sx: 0,
    sy: (sh0 - sh) / 2,
    sw,
    sh,
  };
}
