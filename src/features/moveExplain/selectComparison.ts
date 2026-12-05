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

function sameIntersection(a: CandidateMove, b: CandidateMove): boolean {
  return a.x === b.x && a.y === b.y;
}

function toGtp(move: CandidateMove, boardSize: number): string {
  return formatGtpMove(move.x, move.y, boardSize);
}

/**
 * 決定對比雙方：預設 AI #1 vs #2；若提供 `preferredNegative`（選中／釘選候選）且與最佳手不同，則以其為 negative。
 */
export function selectMoveExplainComparison(args: {
  analysis: AnalysisResult | null | undefined;
  boardSize: number;
  preferredNegative?: CandidateMove | null;
}): MoveExplainComparison | null {
  if (args.boardSize !== MOVE_EXPLAIN_BOARD_SIZE) return null;
  const moves = args.analysis?.moves ?? [];
  if (moves.length < 2) return null;

  const ranked = sortedCandidates(moves);
  const positive = ranked[0]!;
  let negative: CandidateMove | null = null;

  const preferred = args.preferredNegative ?? null;
  if (preferred && !sameIntersection(preferred, positive)) {
    const match = ranked.find((m) => sameIntersection(m, preferred));
    negative = match ?? preferred;
  }
  if (!negative) {
    negative = ranked[1] ?? null;
  }
  if (!negative || sameIntersection(positive, negative)) return null;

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
