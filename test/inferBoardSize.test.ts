import { describe, expect, it } from 'vitest';
import {
  inferBoardSizeFromPitch,
  inferBoardSizeFromStoneSpan,
  snapToStandardBoardSize,
} from '../src/features/scanner/inferBoardSize';

describe('inferBoardSize', () => {
  it('snaps estimated line counts to 9 / 13 / 19', () => {
    expect(snapToStandardBoardSize(8.7)).toBe(9);
    expect(snapToStandardBoardSize(10)).toBe(9);
    expect(snapToStandardBoardSize(12.2)).toBe(13);
    expect(snapToStandardBoardSize(18.5)).toBe(19);
  });

  it('infers 9×9 from ROI and pitch of a 9-line board', () => {
    // 8 intervals × pitch 40 = 320 span → 9 lines
    expect(inferBoardSizeFromPitch(320, 320, 40, 40)).toBe(9);
  });

  it('infers 19×19 from ROI and fine pitch', () => {
    expect(inferBoardSizeFromPitch(360, 360, 20, 20)).toBe(19);
  });

  it('infers from stone span', () => {
    expect(inferBoardSizeFromStoneSpan(8, 8)).toBe(9);
    expect(inferBoardSizeFromStoneSpan(12, 10)).toBe(13);
    expect(inferBoardSizeFromStoneSpan(18, 17)).toBe(19);
  });
});
