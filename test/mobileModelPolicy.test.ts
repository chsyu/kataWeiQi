import { describe, expect, it, vi } from 'vitest';
import {
  confirmLoadB18OnMobile,
  mobileB18WarningMessage,
  prefersLightweightKataGoModel,
} from '../src/utils/mobileModelPolicy';

describe('mobileModelPolicy', () => {
  it('prefers lightweight weights on phones', () => {
    expect(prefersLightweightKataGoModel('mobile')).toBe(true);
    expect(prefersLightweightKataGoModel('desktop')).toBe(false);
  });

  it('asks for confirmation before loading b18 on mobile', () => {
    const confirm = vi.fn().mockReturnValue(false);
    expect(confirmLoadB18OnMobile('zh-TW', 'mobile', confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledWith(mobileB18WarningMessage('zh-TW'));
  });

  it('skips confirmation on desktop', () => {
    const confirm = vi.fn().mockReturnValue(false);
    expect(confirmLoadB18OnMobile('en', 'desktop', confirm)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });
});
