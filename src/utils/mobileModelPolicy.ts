import { getDeviceClass, type DeviceClass } from './browserModelBudget';

/** Phones/tablets should prefer the lightweight net; b18 often OOM-kills Safari. */
export function prefersLightweightKataGoModel(
  deviceClass: DeviceClass = getDeviceClass(),
): boolean {
  return deviceClass === 'mobile';
}

export function mobileB18WarningMessage(lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  return lang === 'zh-TW'
    ? '此裝置為手機／平板：強力 b18 在 Safari／WebGPU 上很容易記憶體不足而閃退。建議改用「輕量測試模型」；若仍要載入 b18，請把思考次數降到 150–300，並做好可能閃退的準備。確定繼續載入 b18？'
    : 'This is a phone/tablet: Strong b18 often runs out of memory and crashes Safari/WebGPU. Prefer the lightweight test model. If you continue with b18, keep visits around 150–300 and expect possible crashes. Load b18 anyway?';
}

export function mobileB18NoticeTitle(lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  return lang === 'zh-TW' ? '手機不建議使用強力 b18' : 'Strong b18 is not recommended on phones';
}

export function mobileB18NoticeBody(lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  return lang === 'zh-TW'
    ? 'iPhone／iPad Safari 的網頁記憶體上限遠低於實體 RAM，載入 b18 時即使思考次數不高也可能直接閃退。此裝置建議使用輕量測試模型；較強分析請改用桌機。'
    : 'iPhone/iPad Safari gives web pages far less memory than device RAM, so b18 can crash the tab even at low visits. Prefer the lightweight test model here; use a desktop for stronger analysis.';
}

export function mobileLightweightRecommendTitle(lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  return lang === 'zh-TW' ? '手機建議：輕量測試模型' : 'Phone recommendation: lightweight model';
}

export function mobileLightweightRecommendBody(lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  return lang === 'zh-TW'
    ? '已依裝置自動建議輕量權重，較不易閃退。需要更強分析時，請在桌機使用強力 b18。'
    : 'This device automatically prefers the lightweight weights for stability. Use Strong b18 on a desktop for deeper review.';
}

/**
 * Ask before loading b18 on mobile. Returns true if the caller may proceed.
 * Desktop always returns true without prompting.
 */
export function confirmLoadB18OnMobile(
  lang: 'zh-TW' | 'en' = 'zh-TW',
  deviceClass: DeviceClass = getDeviceClass(),
  confirmImpl: (message: string) => boolean = (message) => {
    if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
    return window.confirm(message);
  },
): boolean {
  if (!prefersLightweightKataGoModel(deviceClass)) return true;
  return confirmImpl(mobileB18WarningMessage(lang));
}
