import { describe, expect, it } from 'vitest';
import { getObjectCoverSourceRect } from '../src/utils/objectCoverCrop';

describe('getObjectCoverSourceRect', () => {
  it('crops left/right when source is wider than the view', () => {
    // 1920×1080 into 400×800 portrait view → scale by height, crop width
    const crop = getObjectCoverSourceRect(1920, 1080, 400, 800);
    expect(crop.sy).toBe(0);
    expect(crop.sh).toBe(1080);
    expect(crop.sw).toBeCloseTo(1080 * (400 / 800), 5);
    expect(crop.sx).toBeCloseTo((1920 - crop.sw) / 2, 5);
  });

  it('crops top/bottom when source is taller than the view', () => {
    const crop = getObjectCoverSourceRect(1080, 1920, 800, 400);
    expect(crop.sx).toBe(0);
    expect(crop.sw).toBe(1080);
    expect(crop.sh).toBeCloseTo(1080 / (800 / 400), 5);
    expect(crop.sy).toBeCloseTo((1920 - crop.sh) / 2, 5);
  });

  it('uses the full frame when aspects match', () => {
    const crop = getObjectCoverSourceRect(1000, 1000, 500, 500);
    expect(crop).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 1000 });
  });
});
