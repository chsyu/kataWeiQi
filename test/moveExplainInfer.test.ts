import { describe, expect, it } from 'vitest';
import { buildMoveExplanation } from '../src/features/moveExplain/buildExplanation';
import { inferMotifs } from '../src/features/moveExplain/inferMotifs';
import { BINPROP_GO_MOTIFS } from '../src/features/moveExplain/motifs/catalog';
import type { AnalysisResult, BoardState, CandidateMove } from '../src/types';

function emptyBoard(): BoardState {
  return Array.from({ length: 19 }, () => Array.from({ length: 19 }, () => null));
}

function candidate(partial: Partial<CandidateMove> & Pick<CandidateMove, 'x' | 'y' | 'order'>): CandidateMove {
  return {
    winRate: 0.5,
    scoreLead: 0,
    visits: 20,
    pointsLost: 0,
    ...partial,
  };
}

describe('inferMotifs', () => {
  it('ranks the parity motif when positive has more stones', () => {
    const pos = Array.from({ length: 19 }, () => '.'.repeat(19));
    const neg = Array.from({ length: 19 }, () => '.'.repeat(19));
    // Black more stones on positive
    pos[3] = 'B'.repeat(19);
    neg[3] = 'W'.repeat(10) + '.'.repeat(9);

    const parity = BINPROP_GO_MOTIFS.find((m) => m.id === 'fe12b05cedcc88c4');
    expect(parity).toBeTruthy();
    const result = inferMotifs(
      [{ boardRows: pos, color: 'B' }],
      [{ boardRows: neg, color: 'B' }],
      { motifs: parity ? [parity] : [], topK: 1, minFit: 0.5 },
    );
    expect(result.selected).toHaveLength(1);
    expect(result.selected[0]!.id).toBe('fe12b05cedcc88c4');
    expect(result.selected[0]!.supportFit).toBe(1);
  });

  it('builds an explanation from analysis candidates', () => {
    const board = emptyBoard();
    const analysis: AnalysisResult = {
      rootWinRate: 0.6,
      rootScoreLead: 3,
      territory: [],
      moves: [
        candidate({ x: 3, y: 15, order: 0, pv: ['D4', 'Q16'] }),
        candidate({ x: 15, y: 3, order: 1, pv: ['Q16', 'D4'] }),
      ],
    };
    const payload = buildMoveExplanation({
      board,
      toPlay: 'black',
      analysis,
    });
    expect(payload.positiveGtp).toBe('D4');
    expect(payload.negativeGtp).toBe('Q16');
    expect(payload.result.selected.length).toBeGreaterThan(0);
    expect(payload.result.selected[0]!.nameZh.length).toBeGreaterThan(0);
  });
});

describe('motif player-facing copy', () => {
  it('avoids algorithm jargon in Traditional Chinese labels', () => {
    const banned = ['多尺度', '視窗', '加權', '膨脹', '侵蝕', '射線', '奇偶校正', '健康帳'];
    for (const motif of BINPROP_GO_MOTIFS) {
      for (const word of banned) {
        expect(motif.nameZh.includes(word), `${motif.id} nameZh has ${word}`).toBe(false);
        expect(motif.descriptionZh.includes(word), `${motif.id} descriptionZh has ${word}`).toBe(false);
      }
      expect(motif.nameZh.length).toBeGreaterThan(1);
      expect(motif.descriptionZh.length).toBeGreaterThan(8);
    }
  });
});

