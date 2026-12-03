/**
 * 在已鎖定的透視四角上重判棋子：環形亮度＋可選 Moku 點重映射合併。
 * 解決「盤框大致正確但譜字／外框線導致滿盤誤判」的情況。
 */

import { createUnitSquareToQuadMap } from '../../utils/mokuPostprocess';
import { remapCachedMokuStones } from '../../utils/mokuClient';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import type { CornerFractions } from '../../utils/photoBoardCorners';
import type { BoardSize } from '../../types';
import {
  estimateWoodLuminance,
} from './roiGridSample';
import {
  loadImageDataFromUrl,
  sampleAnnularLuminanceStats,
  type AnnularLuminanceStats,
} from './imageData';

function mergePreferMoku(
  moku: readonly PhotoBoardStone[] | null | undefined,
  luminance: readonly PhotoBoardStone[],
): PhotoBoardStone[] {
  const n = luminance.length;
  const out: PhotoBoardStone[] = Array.from({ length: n }, () => null);
  for (let i = 0; i < n; i++) {
    const m = moku?.[i] ?? null;
    const l = luminance[i] ?? null;
    // 有 Moku 偵測點時優先採信（螢幕譜字對亮度干擾大）
    if (m) out[i] = m;
    else out[i] = l;
  }
  return out;
}

/**
 * 以透視角點鋪 N×N，環形採樣判子（抗譜字、抗外框細線）。
 */
export function sampleStonesOnCornerFractions(
  image: ImageData,
  corners: CornerFractions,
  boardSize: number,
): PhotoBoardStone[] {
  const size = Math.max(5, Math.min(19, boardSize));
  const last = size - 1;
  const map = createUnitSquareToQuadMap(corners);
  const tl = map(0, 0);
  const tr = map(1, 0);
  const pitch = Math.hypot(tr.x - tl.x, tr.y - tl.y) / last;
  const radius = Math.max(2.5, pitch * 0.3);

  const stats: AnnularLuminanceStats[] = [];
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const pt = map(gx / last, gy / last);
      const px = pt.x * image.width;
      const py = pt.y * image.height;
      stats.push(
        sampleAnnularLuminanceStats(image, px, py, radius, {
          innerRatio: 0.4,
          darkBelow: 105,
          brightAbove: 195,
        }),
      );
    }
  }

  const medians = stats.map((s) => s.median);
  const wood = estimateWoodLuminance(medians);
  const sorted = [...medians].sort((a, b) => a - b);
  const p12 = sorted[Math.floor(sorted.length * 0.12)] ?? wood;
  const p88 = sorted[Math.floor(sorted.length * 0.88)] ?? wood;

  const blackDelta = 22;
  const whiteDelta = 20;
  // 實心棋子：環帶多數像素同色；細外框線 darkFraction 通常 < 0.4
  const minBodyFraction = 0.42;

  return stats.map((s) => {
    const isBlackLum =
      s.median <= wood - blackDelta
      || (s.median <= p12 && s.median < wood - blackDelta * 0.5);
    const isWhiteLum =
      s.median >= wood + whiteDelta
      || (s.median >= p88 && s.median > wood + whiteDelta * 0.5);

    if (isBlackLum && s.darkFraction >= minBodyFraction) return 'black';
    if (isWhiteLum && s.brightFraction >= minBodyFraction) return 'white';
    return null;
  });
}

export type RefineStonesOnCornersResult = {
  stones: PhotoBoardStone[];
  source: 'moku+luminance' | 'luminance' | 'moku';
  filled: number;
};

/**
 * 角點鎖定後重判棋子：Moku remap（若有快取）＋透視環形亮度合併。
 */
export async function refineStonesOnLockedCorners(
  photoUrl: string,
  corners: CornerFractions,
  boardSize: BoardSize,
  options?: { sensitivity?: number; maxSide?: number },
): Promise<RefineStonesOnCornersResult> {
  const image = await loadImageDataFromUrl(photoUrl, { maxSide: options?.maxSide ?? 1280 });
  const luminance = sampleStonesOnCornerFractions(image, corners, boardSize);

  const remapped = remapCachedMokuStones(
    corners,
    boardSize,
    options?.sensitivity,
  );
  const mokuStones = remapped?.stones ?? null;
  const mokuFilled = mokuStones?.filter(Boolean).length ?? 0;
  const lumFilled = luminance.filter(Boolean).length;

  if (mokuStones && mokuFilled >= 2) {
    const merged = mergePreferMoku(mokuStones, luminance);
    return {
      stones: merged,
      source: lumFilled > 0 ? 'moku+luminance' : 'moku',
      filled: merged.filter(Boolean).length,
    };
  }

  return {
    stones: luminance,
    source: 'luminance',
    filled: lumFilled,
  };
}
