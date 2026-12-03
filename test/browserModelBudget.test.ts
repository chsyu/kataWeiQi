import { describe, expect, it } from 'vitest';
import {
  describeBrowserModelBudget,
  getBrowserModelBudgetBytes,
  getDeviceClass,
  isLikelyBrowserUnsupportedArchitecture,
  MIB,
} from '../src/utils/browserModelBudget';

describe('browserModelBudget', () => {
  it('classifies phones vs desktops from UA / userAgentData', () => {
    expect(
      getDeviceClass({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
        maxTouchPoints: 5,
      }),
    ).toBe('mobile');
    expect(
      getDeviceClass({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
        maxTouchPoints: 0,
        userAgentData: { mobile: false },
      }),
    ).toBe('desktop');
    expect(
      getDeviceClass({
        userAgent: 'Mozilla/5.0 (Linux; Android 14)',
        maxTouchPoints: 5,
        userAgentData: { mobile: true },
      }),
    ).toBe('mobile');
  });

  it('raises compressed-weight budgets by device class and memory', () => {
    expect(getBrowserModelBudgetBytes('mobile', 4)).toBe(256 * MIB);
    expect(getBrowserModelBudgetBytes('mobile', 8)).toBe(512 * MIB);
    expect(getBrowserModelBudgetBytes('desktop', 4)).toBe(512 * MIB);
    expect(getBrowserModelBudgetBytes('desktop', 8)).toBe(768 * MIB);
    expect(getBrowserModelBudgetBytes('desktop', 16)).toBe(1024 * MIB);
  });

  it('flags transformer nets this TF.js port cannot parse', () => {
    expect(isLikelyBrowserUnsupportedArchitecture('kata1-b28c512nbt-s1')).toBe(false);
    expect(isLikelyBrowserUnsupportedArchitecture('kata1-tf36c2992x256x16xh2-s123')).toBe(true);
  });

  it('describes the budget in Traditional Chinese', () => {
    expect(
      describeBrowserModelBudget(
        { deviceClass: 'desktop', deviceMemoryGiB: 8, maxBytes: 768 * MIB, maxLabel: '768 MB' },
        'zh-TW',
      ),
    ).toContain('桌機');
    expect(
      describeBrowserModelBudget(
        { deviceClass: 'desktop', deviceMemoryGiB: 8, maxBytes: 768 * MIB, maxLabel: '768 MB' },
        'zh-TW',
      ),
    ).toContain('768 MB');
  });
});
