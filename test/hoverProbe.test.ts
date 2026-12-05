import { describe, expect, it } from 'vitest';
import {
  candidatePvNeedsExpansion,
  findHoverProbeCandidate,
  formatHoverProbeLabel,
  HOVER_PROBE_ENRICH_VISITS,
  HOVER_PROBE_QUICK_MAX_TIME_MS,
  HOVER_PROBE_QUICK_VISITS,
  preferRicherCandidatePv,
  shouldDeferIdleAnalysisForHoverProbe,
  synthesizeHoverProbeMove,
} from '../src/utils/hoverProbe';
import type { CandidateMove } from '../src/types';

const sampleMove = (over: Partial<CandidateMove> = {}): CandidateMove => ({
  x: 3,
  y: 3,
  winRate: 0.62,
  scoreLead: 2.5,
  visits: 40,
  pointsLost: 0.4,
  order: 0,
  pv: ['D16', 'Q4', 'D4'],
  ...over,
});

describe('hoverProbe', () => {
  it('finds a candidate by coordinate', () => {
    const moves = [sampleMove({ x: 2, y: 2 }), sampleMove({ x: 5, y: 5, order: 1 })];
    expect(findHoverProbeCandidate(moves, 5, 5)?.order).toBe(1);
    expect(findHoverProbeCandidate(moves, 1, 1)).toBeNull();
  });

  it('synthesizes a candidate whose PV starts with the probed move', () => {
    const move = synthesizeHoverProbeMove({
      x: 3,
      y: 3,
      boardSize: 19,
      sideToMove: 'black',
      afterMove: {
        rootWinRate: 0.55,
        rootScoreLead: 1.2,
        rootVisits: 48,
        moves: [
          {
            x: 15,
            y: 3,
            winRate: 0.45,
            scoreLead: -1.2,
            visits: 20,
            pointsLost: 0,
            order: 0,
            pv: ['Q16', 'D4'],
          },
        ],
      },
      rootBefore: { rootWinRate: 0.6, rootScoreLead: 2.0 },
    });
    expect(move.pv?.[0]).toBe('D16');
    expect(move.pv?.slice(1)).toEqual(['Q16', 'D4']);
    expect(move.winRate).toBe(0.55);
    expect(move.scoreLead).toBe(1.2);
    expect(move.pointsLost).toBeCloseTo(0.8, 5);
  });

  it('formats hover labels with the trainer metric', () => {
    const move = sampleMove({ pointsLost: 1.5, winRate: 0.58, scoreLead: 3 });
    expect(
      formatHoverProbeLabel({
        move,
        metric: 'top_move_score',
        currentPlayer: 'black',
      })
    ).toBe('3.0');
    expect(
      formatHoverProbeLabel({
        move,
        metric: 'top_move_winrate',
        currentPlayer: 'white',
      })
    ).toBe('42.0');
    expect(
      formatHoverProbeLabel({
        move,
        metric: 'top_move_delta_score',
        currentPlayer: 'black',
      })
    ).toBe('-1.5');
  });

  it('treats short PV as needing expansion and prefers the richer line', () => {
    const short = sampleMove({ pv: ['C3'] });
    const twoPly = sampleMove({ pv: ['C3', 'Q16'] });
    const long = sampleMove({ pv: ['C3', 'Q16', 'D4', 'Q4', 'C4', 'D3'] });
    expect(candidatePvNeedsExpansion(short)).toBe(true);
    // 僅兩手不算「有後續」——否則棋盤探針會停在兩步編號。
    expect(candidatePvNeedsExpansion(twoPly)).toBe(true);
    expect(candidatePvNeedsExpansion(long)).toBe(false);
    expect(preferRicherCandidatePv(short, long)?.pv).toEqual(long.pv);
    expect(preferRicherCandidatePv(long, short)?.pv).toEqual(long.pv);
  });

  it('keeps an explicit candidate hover when the probe is for a different point', () => {
    // 不變式：候選優先於探針；不同座標不得被探針蓋掉後續變化。
    const candidate = sampleMove({ x: 3, y: 3, pv: ['D16', 'Q4', 'D4'] });
    const probeOther = sampleMove({ x: 15, y: 3, pv: ['Q16', 'D16'] });
    expect(preferRicherCandidatePv(candidate, probeOther)).toEqual(candidate);
  });

  it('defers idle/continuous interactive only while the hover probe is running', () => {
    // interactiveToken++ 會 abort background；running 期間必須擋 ifIdle 分析。
    // gameStore.runAnalysis 在開頭與 interactive analyze() 啟動前各檢查一次，
    // 避免 defer 通過後探針才變 running 的 race；候選列表／選點優先權不變。
    expect(shouldDeferIdleAnalysisForHoverProbe(null)).toBe(false);
    expect(shouldDeferIdleAnalysisForHoverProbe({ status: 'ready' })).toBe(false);
    expect(shouldDeferIdleAnalysisForHoverProbe({ status: 'error' })).toBe(false);
    expect(shouldDeferIdleAnalysisForHoverProbe({ status: 'running' })).toBe(true);
  });

  it('keeps quick probe cheaper than enrich so first paint stays near dwell time', () => {
    expect(HOVER_PROBE_QUICK_VISITS).toBeLessThan(HOVER_PROBE_ENRICH_VISITS);
    expect(HOVER_PROBE_QUICK_MAX_TIME_MS).toBeLessThanOrEqual(1000);
  });
});
