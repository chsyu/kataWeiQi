import { parseGtpMove } from '../lib/gtp';
import { DEFAULT_BOARD_SIZE, type BoardSize, type RegionOfInterest } from '../types';

/**
 * 將單一座標字串解析為棋盤平面索引（y * boardSize + x）。
 * 支援兩種格式：
 * 1. GTP 座標（例如 "D4"、"Q16"；"pass" 回傳 null，因 Pass 永遠保留不需遮罩）
 * 2. 逗號座標（例如 "3,15"）
 */
export function parseAllowedMoveCoord(raw: string, boardSize: BoardSize = DEFAULT_BOARD_SIZE): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 先嘗試 "x,y" 座標格式
  const xyMatch = /^(\d+)\s*,\s*(\d+)$/.exec(trimmed);
  if (xyMatch) {
    const x = Number.parseInt(xyMatch[1]!, 10);
    const y = Number.parseInt(xyMatch[2]!, 10);
    if (x >= 0 && x < boardSize && y >= 0 && y < boardSize) {
      return y * boardSize + x;
    }
    return null;
  }

  // 再嘗試標準 GTP 座標（忽略 pass，因為搜尋引擎固定保留 Pass）
  const parsed = parseGtpMove(trimmed, boardSize);
  if (!parsed || parsed.kind === 'pass') return null;
  return parsed.y * boardSize + parsed.x;
}

/**
 * 將允許落子的座標集合轉換為 MCTS `expandNode` 使用的 Uint8Array 遮罩。
 * - 若未提供或無有效棋盤座標，回傳 null（維持全盤標準搜索，保持向後相容）。
 * - 遮罩中 1 代表允許展開，0 代表過濾排除（Pass 不受此遮罩影響，永遠保留）。
 */
export function buildAllowedMovesMaskFromSet(
  allowedMoves: ReadonlySet<string> | readonly string[] | null | undefined,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
): Uint8Array | null {
  if (!allowedMoves) return null;

  const mask = new Uint8Array(boardSize * boardSize);
  let count = 0;
  for (const coord of allowedMoves) {
    const idx = parseAllowedMoveCoord(coord, boardSize);
    if (idx !== null && mask[idx] === 0) {
      mask[idx] = 1;
      count++;
    }
  }
  return count > 0 ? mask : null;
}

/**
 * 取兩個可選區域遮罩的交集。
 * 若兩者皆為 null/undefined 則回傳 null；若僅其一存在則複製或回傳該遮罩。
 */
export function mergeAllowedMovesMasks(
  a: Uint8Array | null | undefined,
  b: Uint8Array | null | undefined,
): Uint8Array | null {
  if (!a && !b) return null;
  if (!a) return new Uint8Array(b!);
  if (!b) return new Uint8Array(a);

  const len = Math.min(a.length, b.length);
  const merged = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    merged[i] = a[i] === 1 && b[i] === 1 ? 1 : 0;
  }
  return merged;
}

/**
 * 產生 `allowedMoves` 的正規化快取鍵值（供 Worker 搜尋樹重用比對）。
 */
export function buildAllowedMovesKey(
  allowedMoves: ReadonlySet<string> | readonly string[] | null | undefined,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
): string | null {
  const mask = buildAllowedMovesMaskFromSet(allowedMoves, boardSize);
  if (!mask) return null;

  const indices: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 1) indices.push(i);
  }
  return indices.length > 0 ? indices.join(',') : null;
}

/**
 * 決定實際傳入 MCTS 的貼目值。
 * 若提供有效的 `overrideKomi`（例如死活題設為 0），則優先使用；否則沿用原盤面 `komi`。
 */
export function resolveEffectiveKomi(komi: number, overrideKomi?: number): number {
  if (overrideKomi !== undefined && Number.isFinite(overrideKomi)) {
    return overrideKomi;
  }
  return komi;
}

/**
 * 將框選的矩形解題區域（RegionOfInterest）轉換為 `"x,y"` 座標集合，
 * 供自訂死活題編輯器直接傳入 `allowedMoves`。
 */
export function buildAllowedMovesSetFromRegion(
  region: RegionOfInterest,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
): Set<string> {
  const xMin = Math.max(0, Math.min(boardSize - 1, Math.min(region.xMin, region.xMax)));
  const xMax = Math.max(0, Math.min(boardSize - 1, Math.max(region.xMin, region.xMax)));
  const yMin = Math.max(0, Math.min(boardSize - 1, Math.min(region.yMin, region.yMax)));
  const yMax = Math.max(0, Math.min(boardSize - 1, Math.max(region.yMin, region.yMax)));

  const moves = new Set<string>();
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      moves.add(`${x},${y}`);
    }
  }
  return moves;
}

export type LocalSolveSearchParams = {
  allowedMoves?: string[];
  overrideKomi?: number;
  /** 供 analysis cache key 使用；無 ROI 時為空字串。 */
  cacheKeyPart: string;
};

/**
 * 有 ROI 時鎖死局部搜索：allowedMoves 覆蓋整棵樹，貼目覆寫為 0。
 * 無 ROI 時回傳空參數，維持全盤標準分析。
 */
export function localSolveSearchParams(
  region: RegionOfInterest | null | undefined,
  boardSize: BoardSize = DEFAULT_BOARD_SIZE,
): LocalSolveSearchParams {
  if (!region) return { cacheKeyPart: '' };
  const set = buildAllowedMovesSetFromRegion(region, boardSize);
  const key = buildAllowedMovesKey(set, boardSize);
  if (!key) return { cacheKeyPart: '' };
  return {
    allowedMoves: Array.from(set),
    overrideKomi: 0,
    cacheKeyPart: `local:${key}:komi0`,
  };
}
