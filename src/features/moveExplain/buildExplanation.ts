import type { AnalysisResult, BoardState, CandidateMove, Player } from '../../types';
import { sampleBoardsAlongPv } from './applyPvBoards';
import {
  boardStateToBinPropRows,
  isNineteenByNineteen,
  playerToBinPropColor,
  type BinPropColor,
} from './boardRows';
import { inferMotifs, type InferMotifsResult, type MotifSupportPosition } from './inferMotifs';
import { comparisonPv, selectMoveExplainComparison } from './selectComparison';

export type MoveExplainRequest = {
  board: BoardState;
  toPlay: Player;
  analysis: AnalysisResult | null | undefined;
  preferredPositive?: CandidateMove | null;
  preferredNegative?: CandidateMove | null;
  compareMoves?: readonly [CandidateMove, CandidateMove] | null;
  suicideLegal?: boolean;
};

export type MoveExplainPayload = {
  positiveGtp: string;
  negativeGtp: string;
  color: BinPropColor;
  result: InferMotifsResult;
};

function toSupport(
  boards: BoardState[],
  color: BinPropColor,
): MotifSupportPosition[] {
  return boards.map((board) => ({
    boardRows: boardStateToBinPropRows(board),
    color,
  }));
}

/**
 * 從目前局面與分析結果建立 BinProp 對比解釋。
 */
export function buildMoveExplanation(args: MoveExplainRequest): MoveExplainPayload {
  if (!isNineteenByNineteen(args.board)) {
    throw new Error('走法解釋僅支援 19 路');
  }
  const comparison = selectMoveExplainComparison({
    analysis: args.analysis,
    boardSize: args.board.length,
    preferredPositive: args.preferredPositive,
    preferredNegative: args.preferredNegative,
    compareMoves: args.compareMoves,
  });
  if (!comparison) {
    throw new Error('需要至少兩個候選著手才能解釋');
  }

  const color = playerToBinPropColor(args.toPlay);
  const positiveSamples = sampleBoardsAlongPv({
    board: args.board,
    toPlay: args.toPlay,
    pv: comparisonPv(comparison.positive, args.board.length),
    step: 2,
    maxSamples: 4,
    suicideLegal: args.suicideLegal,
  });
  const negativeSamples = sampleBoardsAlongPv({
    board: args.board,
    toPlay: args.toPlay,
    pv: comparisonPv(comparison.negative, args.board.length),
    step: 2,
    maxSamples: 4,
    suicideLegal: args.suicideLegal,
  });

  if (positiveSamples.length === 0 || negativeSamples.length === 0) {
    throw new Error('無法重播候選變化圖');
  }

  const result = inferMotifs(
    toSupport(
      positiveSamples.map((s) => s.board),
      color,
    ),
    toSupport(
      negativeSamples.map((s) => s.board),
      color,
    ),
  );

  return {
    positiveGtp: comparison.positiveGtp,
    negativeGtp: comparison.negativeGtp,
    color,
    result,
  };
}

export function moveExplainCacheKey(args: {
  nodeId: string;
  positiveGtp: string;
  negativeGtp: string;
}): string {
  return `${args.nodeId}|${args.positiveGtp}|${args.negativeGtp}`;
}
