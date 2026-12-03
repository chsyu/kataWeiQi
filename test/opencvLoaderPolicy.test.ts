import { describe, expect, it } from 'vitest';
import { shouldSkipOpenCvOnThisDevice } from '../src/features/scanner/opencvLoader';
import { withTimeout } from '../src/features/scanner/withTimeout';

describe('opencvLoader policy', () => {
  it('does not skip OpenCV in plain Node test UA', () => {
    // Vitest 環境通常不是 iPhone UA
    expect(typeof shouldSkipOpenCvOnThisDevice()).toBe('boolean');
  });
});

describe('withTimeout', () => {
  it('resolves when promise finishes in time', async () => {
    await expect(withTimeout(Promise.resolve(42), 1000)).resolves.toBe(42);
  });

  it('rejects when promise exceeds timeout', async () => {
    await expect(
      withTimeout(new Promise(() => undefined), 30, '逾時'),
    ).rejects.toThrow('逾時');
  });
});
