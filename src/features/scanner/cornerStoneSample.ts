/**
 * 在已鎖定的透視四角上重判棋子：
 * - 預設：Moku remap 為主，古典／扭曲分類僅填空點
 * - 使用者明確重判時可走 warped k-means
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

/** Moku 優先；亮度／古典只填空格，絕不覆寫已有 Moku 子。 */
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
  source: 'moku' | 'moku+fill' | 'warped' | 'luminance' | 'moku+warped';
  filled: number;
};

export type RefineStonesOptions = {
  sensitivity?: number;
  maxSide?: number;
  /**
   * - `moku-first`：信任 Moku，古典／扭曲只填空（預設）
   * - `warped`：強制扭曲 k-means 重判（使用者「依角點重判」）
   * - `luminance`：僅環形亮度
   */
  mode?: 'moku-first' | 'warped' | 'luminance';
  /** Moku 棋子數低於此值才用古典填空（moku-first） */
  fillEmptyWhenMokuBelow?: number;
  hints?: CalibrationHint[];
  /** 已有的 Moku 棋子陣列（略過 remap 快取時） */
  mokuStones?: PhotoBoardStone[] | null;
};

/**
 * 角點鎖定後重判棋子。
 */
export async function refineStonesOnLockedCorners(
  photoUrl: string,
  corners: CornerFractions,
  boardSize: BoardSize,
  options: RefineStonesOptions = {},
): Promise<RefineStonesOnCornersResult> {
  const mode = options.mode ?? 'moku-first';
  const image = await loadImageDataFromUrl(photoUrl, { maxSide: options.maxSide ?? 1280 });

  const remapped = remapCachedMokuStones(
    corners,
    boardSize,
    options.sensitivity,
  );
  const mokuStones = options.mokuStones ?? remapped?.stones ?? null;
  const mokuFilled = mokuStones?.filter(Boolean).length ?? 0;

  if (mode === 'warped') {
    const { warped, gridCorners } = warpBoardFromCornerFractions(image, corners);
    const warpedStones = options.hints && options.hints.length > 0
      ? classifyWarpedWithHints(warped, boardSize, options.hints, gridCorners)
      : classifyWarpedIntersections(warped, boardSize, { gridCorners });
    if (mokuStones && mokuFilled >= 2) {
      const merged = mergeFillEmptyOnly(mokuStones, warpedStones);
      return {
        stones: merged,
        source: 'moku+warped',
        filled: merged.filter(Boolean).length,
      };
    }
    return {
      stones: warpedStones,
      source: 'warped',
      filled: warpedStones.filter(Boolean).length,
    };
  }

  if (mode === 'luminance') {
    const luminance = sampleStonesOnCornerFractions(image, corners, boardSize);
    return {
      stones: luminance,
      source: 'luminance',
      filled: luminance.filter(Boolean).length,
    };
  }

  // moku-first：有足夠 Moku 子就直接用；偏低才用 warped／亮度填空
  const fillBelow = options.fillEmptyWhenMokuBelow ?? 2;
  if (mokuStones && mokuFilled >= fillBelow) {
    const densify =
      mokuFilled < Math.max(8, Math.floor(boardSize * boardSize * 0.08));
    if (!densify) {
      return { stones: [...mokuStones], source: 'moku', filled: mokuFilled };
    }
    try {
      const { warped, gridCorners } = warpBoardFromCornerFractions(image, corners);
      const warpedStones = classifyWarpedIntersections(warped, boardSize, { gridCorners });
      const merged = mergeFillEmptyOnly(mokuStones, warpedStones);
      return {
        stones: merged,
        source: 'moku+fill',
        filled: merged.filter(Boolean).length,
      };
    } catch {
      const luminance = sampleStonesOnCornerFractions(image, corners, boardSize);
      const merged = mergeFillEmptyOnly(mokuStones, luminance);
      return {
        stones: merged,
        source: 'moku+fill',
        filled: merged.filter(Boolean).length,
      };
    }
  }

  try {
    const { warped, gridCorners } = warpBoardFromCornerFractions(image, corners);
    const warpedStones = classifyWarpedIntersections(warped, boardSize, { gridCorners });
    return {
      stones: warpedStones,
      source: 'warped',
      filled: warpedStones.filter(Boolean).length,
    };
  } catch {
    const luminance = sampleStonesOnCornerFractions(image, corners, boardSize);
    return {
      stones: luminance,
      source: 'luminance',
      filled: luminance.filter(Boolean).length,
    };
  }
}
