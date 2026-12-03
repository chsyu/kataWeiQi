/**
 * 在已鎖定的透視四角上重判棋子。
 *
 * 重要：譜字／螢幕截圖上，扭曲 k-means 與環形亮度「填空」會把空點、數字、反光
 * 誤判成棋子（曾出現 261 子左上擠成團）。因此預設只信任 Moku remap，
 * 古典路徑僅在明確要求時做「整盤取代」，绝不 merge 填空。
 */

import { remapCachedMokuStones } from '../../utils/mokuClient';
import type { PhotoBoardStone } from '../../utils/photoBoard';
import type { CornerFractions } from '../../utils/photoBoardCorners';
import type { BoardSize } from '../../types';
import { createUnitSquareToQuadMap } from '../../utils/mokuPostprocess';
import { estimateWoodLuminance } from './roiGridSample';
import {
  loadImageDataFromUrl,
  sampleAnnularLuminanceStats,
  type AnnularLuminanceStats,
} from './imageData';
import { warpBoardFromCornerFractions } from './perspectiveWarp';
import {
  classifyWarpedIntersections,
  classifyWarpedWithHints,
  type CalibrationHint,
} from './warpedStoneClassify';

/** 僅在測試／工具中使用：主路徑禁止用古典結果填 Moku 空點。 */
export function mergeFillEmptyOnly(
  primary: readonly PhotoBoardStone[] | null | undefined,
  filler: readonly PhotoBoardStone[],
): PhotoBoardStone[] {
  const n = Math.max(primary?.length ?? 0, filler.length);
  const out: PhotoBoardStone[] = Array.from({ length: n }, () => null);
  for (let i = 0; i < n; i++) {
    const p = primary?.[i] ?? null;
    const f = filler[i] ?? null;
    out[i] = p ?? f;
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
  source: 'moku' | 'warped' | 'luminance' | 'none';
  filled: number;
};

export type RefineStonesOptions = {
  sensitivity?: number;
  maxSide?: number;
  /**
   * - `moku-only`：只 remap Moku（預設，對齊 Kaya）
   * - `warped`：扭曲 k-means 整盤取代（不與 Moku 合併）
   * - `luminance`：環形亮度整盤取代
   */
  mode?: 'moku-only' | 'moku-first' | 'warped' | 'luminance';
  hints?: CalibrationHint[];
  mokuStones?: PhotoBoardStone[] | null;
};

/**
 * 角點鎖定後重判棋子（預設只信任 Moku）。
 */
export async function refineStonesOnLockedCorners(
  photoUrl: string,
  corners: CornerFractions,
  boardSize: BoardSize,
  options: RefineStonesOptions = {},
): Promise<RefineStonesOnCornersResult> {
  const mode = options.mode === 'moku-first' ? 'moku-only' : (options.mode ?? 'moku-only');

  const remapped = remapCachedMokuStones(
    corners,
    boardSize,
    options.sensitivity,
  );
  const mokuStones = options.mokuStones ?? remapped?.stones ?? null;
  const mokuFilled = mokuStones?.filter(Boolean).length ?? 0;

  if (mode === 'moku-only') {
    if (mokuStones && mokuFilled >= 1) {
      return { stones: [...mokuStones], source: 'moku', filled: mokuFilled };
    }
    return {
      stones: Array.from({ length: boardSize * boardSize }, () => null),
      source: 'none',
      filled: 0,
    };
  }

  const image = await loadImageDataFromUrl(photoUrl, { maxSide: options.maxSide ?? 1280 });

  if (mode === 'warped') {
    const { warped, gridCorners } = warpBoardFromCornerFractions(image, corners);
    const warpedStones = options.hints && options.hints.length > 0
      ? classifyWarpedWithHints(warped, boardSize, options.hints, gridCorners)
      : classifyWarpedIntersections(warped, boardSize, { gridCorners });
    return {
      stones: warpedStones,
      source: 'warped',
      filled: warpedStones.filter(Boolean).length,
    };
  }

  const luminance = sampleStonesOnCornerFractions(image, corners, boardSize);
  return {
    stones: luminance,
    source: 'luminance',
    filled: luminance.filter(Boolean).length,
  };
}
