import { describe, expect, it } from 'vitest';
import {
  applyGtpMoveOnBoard,
  sampleBoardsAlongPv,
} from '../src/features/moveExplain/applyPvBoards';
import {
  boardStateToBinPropRows,
  isNineteenByNineteen,
  playerToBinPropColor,
} from '../src/features/moveExplain/boardRows';
import {
  comparisonPv,
  selectMoveExplainComparison,
} from '../src/features/moveExplain/selectComparison';
import type { AnalysisResult, BoardState, CandidateMove } from '../src/types';

function emptyBoard(size = 19): BoardState {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => null));
}

function candidate(partial: Partial<CandidateMove> & Pick<CandidateMove, 'x' | 'y' | 'order'>): CandidateMove {
  return {
    winRate: 0.5,
    scoreLead: 0,
    visits: 10,
    pointsLost: 0,
    ...partial,
  };
}

describe('moveExplain boardRows', () => {
  it('converts 19×19 boards with top row as GTP rank 19', () => {
    const board = emptyBoard();
    board[0]![0] = 'black'; // A19
    board[18]![18] = 'white'; // T1
    const rows = boardStateToBinPropRows(board);
    expect(rows).toHaveLength(19);
    expect(rows[0]![0]).toBe('B');
    expect(rows[18]![18]).toBe('W');
    expect(playerToBinPropColor('black')).toBe('B');
    expect(isNineteenByNineteen(board)).toBe(true);
  });

  it('rejects non-19 boards', () => {
    expect(() => boardStateToBinPropRows(emptyBoard(9))).toThrow(/19/);
    expect(isNineteenByNineteen(emptyBoard(13))).toBe(false);
  });
});

describe('moveExplain applyPvBoards', () => {
  it('applies a stone and captures', () => {
    const board = emptyBoard();
    // White at D16; Black already on N/E/S — C16 fills the last liberty.
    board[3]![3] = 'white'; // D16
    board[2]![3] = 'black'; // D17
    board[3]![4] = 'black'; // E16
    board[4]![3] = 'black'; // D15
    const after = applyGtpMoveOnBoard({
      board,
      toPlay: 'black',
      gtp: 'C16',
    });
    expect(after).not.toBeNull();
    expect(after!.board[3]![3]).toBeNull();
    expect(after!.board[3]![2]).toBe('black');
    expect(after!.toPlay).toBe('white');
  });

  it('samples every two plies and keeps the endpoint', () => {
    const board = emptyBoard();
    const samples = sampleBoardsAlongPv({
      board,
      toPlay: 'black',
      pv: ['D4', 'Q16', 'D16', 'Q4', 'C3'],
      step: 2,
      maxSamples: 4,
    });
    expect(samples.length).toBeGreaterThan(0);
    expect(samples[samples.length - 1]!.ply).toBe(5);
    expect(samples.every((s) => s.board.length === 19)).toBe(true);
  });
});

describe('moveExplain selectComparison', () => {
  const analysis: AnalysisResult = {
    rootWinRate: 0.55,
    rootScoreLead: 2,
    territory: [],
    moves: [
      candidate({ x: 3, y: 3, order: 0, pv: ['D16', 'Q16'] }),
      candidate({ x: 15, y: 3, order: 1, pv: ['Q16', 'D16'] }),
      candidate({ x: 3, y: 15, order: 2, pv: ['D4'] }),
    ],
  };

  it('picks #1 vs #2 by default', () => {
    const cmp = selectMoveExplainComparison({ analysis, boardSize: 19 });
    expect(cmp?.positiveGtp).toBe('D16');
    expect(cmp?.negativeGtp).toBe('Q16');
  });

  it('uses preferred negative when distinct', () => {
    const preferred = analysis.moves[2]!;
    const cmp = selectMoveExplainComparison({
      analysis,
      boardSize: 19,
      preferredNegative: preferred,
    });
    expect(cmp?.negativeGtp).toBe('D4');
  });

  it('orders an arbitrary pair by engine rank', () => {
    const weaker = analysis.moves[2]!;
    const stronger = analysis.moves[1]!;
    const cmp = selectMoveExplainComparison({
      analysis,
      boardSize: 19,
      compareMoves: [weaker, stronger],
    });
    expect(cmp?.positiveGtp).toBe('Q16');
    expect(cmp?.negativeGtp).toBe('D4');
  });

  it('accepts preferredPositive with preferredNegative', () => {
    const cmp = selectMoveExplainComparison({
      analysis,
      boardSize: 19,
      preferredPositive: analysis.moves[2]!,
      preferredNegative: analysis.moves[1]!,
    });
    expect(cmp?.positiveGtp).toBe('Q16');
    expect(cmp?.negativeGtp).toBe('D4');
  });

  it('returns null on non-19 or insufficient candidates', () => {
    expect(selectMoveExplainComparison({ analysis, boardSize: 13 })).toBeNull();
    expect(
      selectMoveExplainComparison({
        analysis: { ...analysis, moves: [analysis.moves[0]!] },
        boardSize: 19,
      }),
    ).toBeNull();
  });

  it('falls back to single-move PV', () => {
    expect(comparisonPv(candidate({ x: 0, y: 0, order: 0 }), 19)).toEqual(['A19']);
  });
});
