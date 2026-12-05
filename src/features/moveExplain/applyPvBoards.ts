import { parseGtpMove } from '../../lib/gtp';
import type { BoardState, Player } from '../../types';
import {
  applyCapturesInPlace,
  applySelfCaptureInPlace,
  boardsEqual,
  getLiberties,
  getOpponent,
} from '../../utils/gameLogic';
import { MOVE_EXPLAIN_BOARD_SIZE } from './boardRows';

export type PvBoardSample = {
  /** 重播至此手數（含）後的盤面。 */
  board: BoardState;
  /** 下一手該誰下。 */
  toPlay: Player;
  /** 已重播的 GTP 手數（含 pass）。 */
  ply: number;
};

/**
 * 在不掛樹上重播一手。僅做簡易打劫（與前一盤相同則拒）與自殺規則；
 * 引擎 PV 預設合法，中途失敗則提早結束取樣。
 */
export function applyGtpMoveOnBoard(args: {
  board: BoardState;
  toPlay: Player;
  gtp: string;
  previousBoard?: BoardState;
  suicideLegal?: boolean;
}): { board: BoardState; toPlay: Player } | null {
  const size = args.board.length;
  const parsed = parseGtpMove(args.gtp, size as 19);
  if (!parsed) return null;

  if (parsed.kind === 'pass') {
    return { board: args.board.map((row) => [...row]), toPlay: getOpponent(args.toPlay) };
  }

  const { x, y } = parsed;
  if (args.board[y]?.[x] != null) return null;

  const next = args.board.map((row) => [...row]);
  next[y]![x] = args.toPlay;
  const captured = applyCapturesInPlace(next, x, y, args.toPlay);
  if (captured.length === 0) {
    const { liberties, group } = getLiberties(next, x, y);
    if (liberties === 0) {
      const suicideLegal = args.suicideLegal ?? false;
      if (!suicideLegal || group.length <= 1) return null;
      applySelfCaptureInPlace(next, x, y);
    }
  }
  if (args.previousBoard && boardsEqual(next, args.previousBoard)) return null;
  return { board: next, toPlay: getOpponent(args.toPlay) };
}

/**
 * 沿 PV 取樣盤面：每 `step` 手取一次，並保證包含末端；最多 `maxSamples` 盤。
 * `pv` 慣例含候選第一手（與引擎輸出一致）。
 */
export function sampleBoardsAlongPv(args: {
  board: BoardState;
  toPlay: Player;
  pv: readonly string[];
  step?: number;
  maxSamples?: number;
  suicideLegal?: boolean;
}): PvBoardSample[] {
  const step = Math.max(1, args.step ?? 2);
  const maxSamples = Math.max(1, args.maxSamples ?? 4);
  if (args.board.length !== MOVE_EXPLAIN_BOARD_SIZE) return [];
  if (args.pv.length === 0) return [];

  const samples: PvBoardSample[] = [];
  let board = args.board;
  let toPlay = args.toPlay;
  let previous: BoardState | undefined;

  for (let i = 0; i < args.pv.length; i += 1) {
    const gtp = args.pv[i]!;
    const applied = applyGtpMoveOnBoard({
      board,
      toPlay,
      gtp,
      previousBoard: previous,
      suicideLegal: args.suicideLegal,
    });
    if (!applied) break;
    previous = board;
    board = applied.board;
    toPlay = applied.toPlay;
    const ply = i + 1;
    const isLast = ply === args.pv.length;
    const onStep = ply % step === 0;
    if (onStep || isLast) {
      samples.push({
        board: board.map((row) => [...row]),
        toPlay,
        ply,
      });
    }
  }

  if (samples.length <= maxSamples) return samples;

  // 均勻保留含末端的子集。
  const kept: PvBoardSample[] = [];
  const last = samples[samples.length - 1]!;
  const body = samples.slice(0, -1);
  const slots = maxSamples - 1;
  if (slots <= 0) return [last];
  for (let i = 0; i < slots; i += 1) {
    const idx = Math.round((i * (body.length - 1)) / Math.max(1, slots - 1));
    const pick = body[Math.min(body.length - 1, Math.max(0, idx))]!;
    if (!kept.some((s) => s.ply === pick.ply)) kept.push(pick);
  }
  kept.push(last);
  return kept;
}
