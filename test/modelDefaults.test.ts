import { describe, expect, it } from 'vitest';
import {
  KATAGO_LEGACY_REMOTE_B18_MODEL_URL,
  KATAGO_RECOMMENDED_MODEL_PATH,
  KATAGO_RECOMMENDED_MODEL_URL,
  isBundledRecommendedB18Model,
  isRemoteRecommendedModelUrl,
  isSmallKataGoModel,
} from '../src/engine/katago/modelDefaults';

describe('modelDefaults', () => {
  it('recognizes the bundled small test network', () => {
    expect(isSmallKataGoModel('/models/katago-small.bin.gz')).toBe(true);
    expect(isSmallKataGoModel(null, 'g170-b6c96-s175395328-d26788732')).toBe(true);
    expect(isSmallKataGoModel(KATAGO_RECOMMENDED_MODEL_PATH)).toBe(false);
  });

  it('recognizes the bundled strong b18 network', () => {
    expect(isBundledRecommendedB18Model('/models/b18c384nbt-uec.bin.gz')).toBe(true);
    expect(isBundledRecommendedB18Model(null, 'b18c384nbt-uec')).toBe(true);
    expect(isBundledRecommendedB18Model('/models/katago-small.bin.gz')).toBe(false);
  });

  it('flags remote strong-b18 URLs that the worker cannot fetch', () => {
    expect(isRemoteRecommendedModelUrl(KATAGO_RECOMMENDED_MODEL_URL)).toBe(true);
    expect(isRemoteRecommendedModelUrl(KATAGO_LEGACY_REMOTE_B18_MODEL_URL)).toBe(true);
    expect(isRemoteRecommendedModelUrl('/models/b18c384nbt-uec.bin.gz')).toBe(false);
    expect(isRemoteRecommendedModelUrl(KATAGO_RECOMMENDED_MODEL_PATH)).toBe(false);
    expect(isRemoteRecommendedModelUrl('https://example.test/other.bin.gz')).toBe(false);
  });
});
