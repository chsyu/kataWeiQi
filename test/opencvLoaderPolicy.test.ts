import { describe, expect, it } from 'vitest';
import {
  shouldSkipOpenCvOnThisDevice,
  shouldWarnOpenCvOnThisDevice,
} from '../src/features/scanner/opencvLoader';
import { withTimeout } from '../src/features/scanner/withTimeout';

describe('opencvLoader policy', () => {
  it('exposes a boolean device warning (alias kept for compatibility)', () => {
    // Vitest 環境通常不是 iPhone UA；此為建議警告，不再強制跳過
    expect(typeof shouldWarnOpenCvOnThisDevice()).toBe('boolean');
    expect(shouldSkipOpenCvOnThisDevice()).toBe(shouldWarnOpenCvOnThisDevice());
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
