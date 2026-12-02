import { describe, expect, it } from 'vitest';
import { isGameInProgress } from '../src/utils/gameInProgress';

describe('isGameInProgress', () => {
  it('treats an AI match as in progress even before the first move', () => {
    expect(isGameInProgress({ moveCount: 0, isAiPlaying: true, isGameEnded: false })).toBe(true);
  });

  it('treats a human game as in progress after the first move', () => {
    expect(isGameInProgress({ moveCount: 1, isAiPlaying: false, isGameEnded: false })).toBe(true);
  });

  it('hides play controls on an empty board with no AI match', () => {
    expect(isGameInProgress({ moveCount: 0, isAiPlaying: false, isGameEnded: false })).toBe(false);
  });

  it('hides play controls after the game has ended', () => {
    expect(isGameInProgress({ moveCount: 42, isAiPlaying: true, isGameEnded: true })).toBe(false);
  });
});
