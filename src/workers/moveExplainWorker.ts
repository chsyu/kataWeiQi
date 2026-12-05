/// <reference lib="webworker" />
import { buildMoveExplanation, type MoveExplainPayload } from '../features/moveExplain/buildExplanation';
import type { AnalysisResult, BoardState, CandidateMove, Player } from '../types';

export type MoveExplainWorkerRequest = {
  id: number;
  board: BoardState;
  toPlay: Player;
  analysis: AnalysisResult;
  preferredNegative?: CandidateMove | null;
  suicideLegal?: boolean;
};

export type MoveExplainWorkerResponse =
  | { id: number; type: 'result'; payload: MoveExplainPayload }
  | { id: number; type: 'error'; message: string };

self.onmessage = (event: MessageEvent<MoveExplainWorkerRequest>) => {
  const msg = event.data;
  try {
    const payload = buildMoveExplanation({
      board: msg.board,
      toPlay: msg.toPlay,
      analysis: msg.analysis,
      preferredNegative: msg.preferredNegative,
      suicideLegal: msg.suicideLegal,
    });
    const response: MoveExplainWorkerResponse = { id: msg.id, type: 'result', payload };
    self.postMessage(response);
  } catch (error) {
    const response: MoveExplainWorkerResponse = {
      id: msg.id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
};
