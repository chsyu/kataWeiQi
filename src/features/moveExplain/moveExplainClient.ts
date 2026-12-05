import type { AnalysisResult, BoardState, CandidateMove, Player } from '../../types';
import type { MoveExplainPayload } from './buildExplanation';
import type { MoveExplainWorkerRequest, MoveExplainWorkerResponse } from '../../workers/moveExplainWorker';

type Pending = {
  resolve: (value: MoveExplainPayload) => void;
  reject: (reason: unknown) => void;
};

let workerInstance: Worker | null = null;
let nextRequestId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../../workers/moveExplainWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerInstance.onmessage = (event: MessageEvent<MoveExplainWorkerResponse>) => {
      const msg = event.data;
      const req = pending.get(msg.id);
      if (!req) return;
      pending.delete(msg.id);
      if (msg.type === 'result') req.resolve(msg.payload);
      else req.reject(new Error(msg.message));
    };
    workerInstance.onerror = (event) => {
      for (const [id, req] of pending.entries()) {
        pending.delete(id);
        req.reject(new Error(event.message || '走法解釋 Worker 發生錯誤'));
      }
      workerInstance?.terminate();
      workerInstance = null;
    };
  }
  return workerInstance;
}

export function runMoveExplanation(args: {
  board: BoardState;
  toPlay: Player;
  analysis: AnalysisResult;
  preferredPositive?: CandidateMove | null;
  preferredNegative?: CandidateMove | null;
  compareMoves?: readonly [CandidateMove, CandidateMove] | null;
  suicideLegal?: boolean;
}): Promise<MoveExplainPayload> {
  const id = nextRequestId;
  nextRequestId += 1;
  const request: MoveExplainWorkerRequest = {
    id,
    board: args.board,
    toPlay: args.toPlay,
    analysis: args.analysis,
    preferredPositive: args.preferredPositive ?? null,
    preferredNegative: args.preferredNegative ?? null,
    compareMoves: args.compareMoves ?? null,
    suicideLegal: args.suicideLegal,
  };
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      getWorker().postMessage(request);
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  });
}
