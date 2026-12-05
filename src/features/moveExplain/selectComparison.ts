import { formatGtpMove } from '../../lib/gtp';
import type { AnalysisResult, CandidateMove } from '../../types';
import { MOVE_EXPLAIN_BOARD_SIZE } from './boardRows';

export type MoveExplainComparison = {
  positive: CandidateMove;
  negative: CandidateMove;
  positiveGtp: string;
  negativeGtp: string;
};

function candidateOrder(move: CandidateMove, fallbackIndex: number): number {
  return Number.isFinite(move.order) && move.order >= 0 ? move.order : fallbackIndex;
}

function sortedCandidates(moves: readonly CandidateMove[]): CandidateMove[] {
  return [...moves].sort((a, b) => candidateOrder(a, 0) - candidateOrder(b, 0));
}

export function sameIntersection(a: CandidateMove, b: CandidateMove): boolean {
  return a.x === b.x && a.y === b.y;
}

function toGtp(move: CandidateMove, boardSize: number): string {
  return formatGtpMove(move.x, move.y, boardSize);
}

function resolveAgainstRanked(
  preferred: CandidateMove,
  ranked: readonly CandidateMove[],
): CandidateMove {
  return ranked.find((m) => sameIntersection(m, preferred)) ?? preferred;
}

/**
 * 依引擎 order 決定對比方向：排序較佳（order 較小）為 positive，較差為 negative。
 */
export function orderExplainPair(
  a: CandidateMove,
  b: CandidateMove,
): { positive: CandidateMove; negative: CandidateMove } {
  const orderA = candidateOrder(a, Number.MAX_SAFE_INTEGER);
  const orderB = candidateOrder(b, Number.MAX_SAFE_INTEGER);
  if (orderA <= orderB) return { positive: a, negative: b };
  return { positive: b, negative: a };
}

/**
 * 決定對比雙方：
 * - 同時提供 positive／negative（或 compareMoves）：依引擎排序定正負
 * - 僅提供 preferredNegative：AI #1 vs 該手
 * - 皆未提供：AI #1 vs #2
 */
export function selectMoveExplainComparison(args: {
  analysis: AnalysisResult | null | undefined;
  boardSize: number;
  preferredPositive?: CandidateMove | null;
  preferredNegative?: CandidateMove | null;
  /** 未排序的兩手；與 preferredPositive／Negative 擇一即可 */
  compareMoves?: readonly [CandidateMove, CandidateMove] | null;
}): MoveExplainComparison | null {
  if (args.boardSize !== MOVE_EXPLAIN_BOARD_SIZE) return null;
  const moves = args.analysis?.moves ?? [];
  if (moves.length < 2) return null;

  const ranked = sortedCandidates(moves);
  let left: CandidateMove | null = null;
  let right: CandidateMove | null = null;

  const pair = args.compareMoves ?? null;
  if (pair && pair.length === 2 && !sameIntersection(pair[0], pair[1])) {
    left = resolveAgainstRanked(pair[0], ranked);
    right = resolveAgainstRanked(pair[1], ranked);
  } else {
    const prefPos = args.preferredPositive
      ? resolveAgainstRanked(args.preferredPositive, ranked)
      : null;
    const prefNeg = args.preferredNegative
      ? resolveAgainstRanked(args.preferredNegative, ranked)
      : null;

    if (prefPos && prefNeg && !sameIntersection(prefPos, prefNeg)) {
      left = prefPos;
      right = prefNeg;
    } else if (prefNeg && !sameIntersection(prefNeg, ranked[0]!)) {
      left = ranked[0]!;
      right = prefNeg;
    } else if (prefPos) {
      left = prefPos;
      right = ranked.find((m) => !sameIntersection(m, prefPos)) ?? null;
    } else {
      left = ranked[0]!;
      right = ranked[1] ?? null;
    }
  }

  if (!left || !right || sameIntersection(left, right)) return null;

  const { positive, negative } = orderExplainPair(left, right);
  return {
    positive,
    negative,
    positiveGtp: toGtp(positive, args.boardSize),
    negativeGtp: toGtp(negative, args.boardSize),
  };
}

/** 候選 PV：若缺少則只回傳該手本身的 GTP。 */
export function comparisonPv(move: CandidateMove, boardSize: number): string[] {
  if (move.pv && move.pv.length > 0) return [...move.pv];
  return [toGtp(move, boardSize)];
}
