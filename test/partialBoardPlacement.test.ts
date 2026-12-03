import { describe, expect, it } from 'vitest';
import {
  expandPlacedStonesToGrid,
  guessCornerFromPartialStones,
  mapPartialStonesToFullBoard,
  placementOffset,
  regionFromPlacedStones,
  PARTIAL_TARGET_FULL_SIZE,
  targetFullBoardSizeFromPartial,
} from '../src/utils/partialBoardPlacement';
import type { PhotoBoardStone } from '../src/utils/photoBoard';

const grid = (size: number, cells: Array<[number, number, 'black' | 'white']>): PhotoBoardStone[] => {
  const stones: PhotoBoardStone[] = Array.from({ length: size * size }, () => null);
  for (const [x, y, player] of cells) stones[y * size + x] = player;
  return stones;
};

describe('partialBoardPlacement', () => {
  it('always imports partial problems onto 19×19', () => {
    expect(PARTIAL_TARGET_FULL_SIZE).toBe(19);
    expect(targetFullBoardSizeFromPartial(5)).toBe(19);
    expect(targetFullBoardSizeFromPartial(7)).toBe(19);
    expect(targetFullBoardSizeFromPartial(9)).toBe(19);
    expect(targetFullBoardSizeFromPartial(13)).toBe(19);
    expect(targetFullBoardSizeFromPartial(19)).toBe(19);
  });

  it('computes corner offsets on a 19 board', () => {
    expect(placementOffset(7, 19, 'top-left')).toEqual({ ox: 0, oy: 0 });
    expect(placementOffset(7, 19, 'top-right')).toEqual({ ox: 12, oy: 0 });
    expect(placementOffset(7, 19, 'bottom-left')).toEqual({ ox: 0, oy: 12 });
    expect(placementOffset(7, 19, 'bottom-right')).toEqual({ ox: 12, oy: 12 });
  });

  it('maps a 5x5 partial diagram into the top-left of 19x19', () => {
    const stones = grid(5, [[0, 0, 'black'], [1, 0, 'white'], [4, 4, 'black']]);
    const placed = mapPartialStonesToFullBoard(stones, 5, 19, 'top-left');
    expect(placed).toEqual([
      { x: 0, y: 0, player: 'black' },
      { x: 1, y: 0, player: 'white' },
      { x: 4, y: 4, player: 'black' },
    ]);
  });

  it('maps into the bottom-right corner with the correct offset', () => {
    const stones = grid(5, [[0, 0, 'black'], [4, 4, 'white']]);
    const placed = mapPartialStonesToFullBoard(stones, 5, 19, 'bottom-right');
    expect(placed).toEqual([
      { x: 14, y: 14, player: 'black' },
      { x: 18, y: 18, player: 'white' },
    ]);
  });

  it('guesses the corner from stone density', () => {
    expect(guessCornerFromPartialStones(grid(5, [[0, 0, 'black'], [1, 0, 'white']]), 5)).toBe('top-left');
    expect(guessCornerFromPartialStones(grid(5, [[4, 4, 'black'], [3, 4, 'white']]), 5)).toBe('bottom-right');
  });

  it('builds an ROI with margin around placed stones', () => {
    const region = regionFromPlacedStones(
      [
        { x: 2, y: 2 },
        { x: 4, y: 3 },
      ],
      19,
      1,
    );
    expect(region).toEqual({ xMin: 1, xMax: 5, yMin: 1, yMax: 4 });
  });

  it('expands placed stones into a full-size grid for SGF export', () => {
    const grid19 = expandPlacedStonesToGrid(
      [
        { x: 0, y: 0, player: 'black' },
        { x: 18, y: 18, player: 'white' },
      ],
      19,
    );
    expect(grid19.length).toBe(361);
    expect(grid19[0]).toBe('black');
    expect(grid19[18 * 19 + 18]).toBe('white');
  });
});
