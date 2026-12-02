import { describe, expect, it } from 'vitest';
import {
  buildAllowedMovesKey,
  buildAllowedMovesMaskFromSet,
  buildAllowedMovesSetFromRegion,
  localSolveSearchParams,
  mergeAllowedMovesMasks,
  parseAllowedMoveCoord,
  resolveEffectiveKomi,
} from '../src/utils/tsumegoSearch';
import { MctsSearch } from '../src/engine/katago/analyzeMcts';
import { setBoardSize } from '../src/engine/katago/fastBoard';
import { formatGtpMove } from '../src/lib/gtp';
import type { BoardState } from '../src/types';
import { loadHarnessModel, runsEngineSuites } from './helpers/engineHarness';

describe('tsumegoSearch 純函式', () => {
  it('可正確解析 GTP 座標與 x,y 座標，並忽略 pass 與越界座標', () => {
    // 19x19：A19 -> (0, 0), T1 -> (18, 18), J10 -> x=8 (跳過 I), y=9
    expect(parseAllowedMoveCoord('A19', 19)).toBe(0);
    expect(parseAllowedMoveCoord('T1', 19)).toBe(18 * 19 + 18);
    expect(parseAllowedMoveCoord('J10', 19)).toBe(9 * 19 + 8);
    expect(parseAllowedMoveCoord('3,4', 19)).toBe(4 * 19 + 3);
    expect(parseAllowedMoveCoord('pass', 19)).toBeNull();
    expect(parseAllowedMoveCoord('I5', 19)).toBeNull();
    expect(parseAllowedMoveCoord('19,0', 19)).toBeNull();

    // 9x9：A9 -> (0, 0), J1 -> (8, 8)
    expect(parseAllowedMoveCoord('A9', 9)).toBe(0);
    expect(parseAllowedMoveCoord('J1', 9)).toBe(8 * 9 + 8);
    expect(parseAllowedMoveCoord('A10', 9)).toBeNull();
  });

  it('buildAllowedMovesMaskFromSet 支援 Set 與陣列，空集合時回傳 null 保持向後相容', () => {
    expect(buildAllowedMovesMaskFromSet(undefined, 9)).toBeNull();
    expect(buildAllowedMovesMaskFromSet(null, 9)).toBeNull();
    expect(buildAllowedMovesMaskFromSet(new Set(), 9)).toBeNull();
    expect(buildAllowedMovesMaskFromSet(['pass', 'invalid'], 9)).toBeNull();

    const mask = buildAllowedMovesMaskFromSet(new Set(['A9', '1,0', 'pass']), 9);
    expect(mask).not.toBeNull();
    expect(mask!.length).toBe(81);
    expect(mask![0]).toBe(1);
    expect(mask![1]).toBe(1);
    expect(mask![2]).toBe(0);
  });

  it('mergeAllowedMovesMasks 可正確取兩個遮罩的交集', () => {
    const a = new Uint8Array([1, 1, 0, 0]);
    const b = new Uint8Array([0, 1, 1, 0]);
    expect(mergeAllowedMovesMasks(null, null)).toBeNull();
    expect(Array.from(mergeAllowedMovesMasks(a, null)!)).toEqual([1, 1, 0, 0]);
    expect(Array.from(mergeAllowedMovesMasks(null, b)!)).toEqual([0, 1, 1, 0]);
    expect(Array.from(mergeAllowedMovesMasks(a, b)!)).toEqual([0, 1, 0, 0]);
  });

  it('buildAllowedMovesKey 與輸入順序無關且具唯一性', () => {
    const k1 = buildAllowedMovesKey(['B9', 'A9', '0,0'], 9);
    const k2 = buildAllowedMovesKey(new Set(['0,0', '1,0']), 9);
    expect(k1).toBe('0,1');
    expect(k2).toBe('0,1');
  });

  it('resolveEffectiveKomi 可安全覆寫貼目為 0 或沿用原值', () => {
    expect(resolveEffectiveKomi(6.5, undefined)).toBe(6.5);
    expect(resolveEffectiveKomi(6.5, Number.NaN)).toBe(6.5);
    expect(resolveEffectiveKomi(6.5, 0)).toBe(0);
    expect(resolveEffectiveKomi(7.5, -1.5)).toBe(-1.5);
  });

  it('buildAllowedMovesSetFromRegion 會將框選區域正規化並轉為座標集合', () => {
    const set = buildAllowedMovesSetFromRegion({ xMin: 2, xMax: 1, yMin: 1, yMax: 0 }, 9);
    expect(set).toEqual(new Set(['1,0', '2,0', '1,1', '2,1']));
  });

  it('localSolveSearchParams 在有 ROI 時鎖 allowedMoves 並覆寫貼目為 0', () => {
    expect(localSolveSearchParams(null, 9)).toEqual({ cacheKeyPart: '' });
    const params = localSolveSearchParams({ xMin: 0, xMax: 1, yMin: 0, yMax: 0 }, 9);
    expect(params.overrideKomi).toBe(0);
    expect(params.allowedMoves).toEqual(['0,0', '1,0']);
    expect(params.cacheKeyPart).toContain('local:');
    expect(params.cacheKeyPart).toContain('komi0');
  });
});

describe.runIf(runsEngineSuites())('MctsSearch allowedMoves 與 overrideKomi 整合驗證', () => {
  it('根節點與子節點展開皆嚴格限制於 allowedMoves（保留 Pass）且套用 overrideKomi', async () => {
    setBoardSize(9);
    const model = await loadHarnessModel();
    const board: BoardState = Array.from({ length: 9 }, () => Array(9).fill(null));

    // 僅允許左上角 3x3 區域（x: 0..2, y: 0..2）
    const allowedSet = buildAllowedMovesSetFromRegion({ xMin: 0, xMax: 2, yMin: 0, yMax: 2 }, 9);
    const allowedGtp = new Set<string>(['pass']);
    for (let y = 0; y <= 2; y++) {
      for (let x = 0; x <= 2; x++) {
        allowedGtp.add(formatGtpMove(x, y, 9).toLowerCase());
      }
    }

    const search = await MctsSearch.create({
      model,
      board,
      currentPlayer: 'black',
      moveHistory: [],
      komi: 6.5,
      overrideKomi: 0,
      rules: 'chinese',
      nnRandomize: false,
      conservativePass: false,
      maxChildren: 16,
      ownershipMode: 'root',
      wideRootNoise: 0,
      allowedMoves: allowedSet,
    });

    expect(search.komi).toBe(0);

    await search.run({
      visits: 24,
      batchSize: 4,
      maxTimeMs: 15_000,
    });

    const analysis = search.getAnalysis({ topK: 12, analysisPvLen: 6 });
    expect(analysis.moves.length).toBeGreaterThan(0);

    for (const move of analysis.moves) {
      const label = move.x < 0 || move.y < 0 ? 'pass' : formatGtpMove(move.x, move.y, 9).toLowerCase();
      expect(allowedGtp.has(label)).toBe(true);
      for (const pvMove of move.pv) {
        expect(allowedGtp.has(pvMove.toLowerCase())).toBe(true);
      }
    }
  }, 30_000);
});
