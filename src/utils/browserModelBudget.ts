/** 1 MiB in bytes. */
export const MIB = 1024 * 1024;

export type DeviceClass = 'mobile' | 'desktop';

export type BrowserModelBudget = {
  deviceClass: DeviceClass;
  /** Approximate device RAM in GiB when the browser reports it. */
  deviceMemoryGiB: number | null;
  /** Max compressed `.bin.gz` size this browser should load. */
  maxBytes: number;
  maxLabel: string;
};

const formatBudgetLabel = (bytes: number): string => {
  const mb = bytes / MIB;
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(0)} MB`;
};

/**
 * Device class for model-memory policy — not layout breakpoints.
 * Viewport width alone mis-classifies narrow desktop windows and phones on monitors.
 */
export function getDeviceClass(
  nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & {
    userAgentData?: { mobile?: boolean };
  } = typeof navigator === 'undefined' ? { userAgent: '', maxTouchPoints: 0 } : navigator,
): DeviceClass {
  const uaDataMobile = nav.userAgentData?.mobile;
  if (typeof uaDataMobile === 'boolean') return uaDataMobile ? 'mobile' : 'desktop';

  const ua = nav.userAgent || '';
  if (/iPhone|iPod|Android.+Mobile|Windows Phone|webOS|BlackBerry|IEMobile/i.test(ua)) {
    return 'mobile';
  }
  // iPadOS 13+ may report as Mac; treat multi-touch Mac UA without desktop markers as mobile-ish.
  if (/iPad/i.test(ua)) return 'mobile';
  if (nav.maxTouchPoints > 1 && /Mobile|Tablet/i.test(ua)) return 'mobile';
  return 'desktop';
}

export function readDeviceMemoryGiB(
  nav: { deviceMemory?: number } = typeof navigator === 'undefined' ? {} : (navigator as Navigator & { deviceMemory?: number }),
): number | null {
  const value = nav.deviceMemory;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Compressed-weight budget for loading into TF.js + IndexedDB.
 * Physical RAM ≠ Safari WebContent quota; mobile stays stricter than desktop.
 */
export function getBrowserModelBudgetBytes(
  deviceClass: DeviceClass = getDeviceClass(),
  deviceMemoryGiB: number | null = readDeviceMemoryGiB(),
): number {
  if (deviceClass === 'mobile') {
    if (deviceMemoryGiB != null && deviceMemoryGiB >= 6) return 512 * MIB;
    return 256 * MIB;
  }
  if (deviceMemoryGiB != null && deviceMemoryGiB >= 16) return 1024 * MIB;
  if (deviceMemoryGiB != null && deviceMemoryGiB >= 8) return 768 * MIB;
  return 512 * MIB;
}

export function getBrowserModelBudget(
  deviceClass: DeviceClass = getDeviceClass(),
  deviceMemoryGiB: number | null = readDeviceMemoryGiB(),
): BrowserModelBudget {
  const maxBytes = getBrowserModelBudgetBytes(deviceClass, deviceMemoryGiB);
  return {
    deviceClass,
    deviceMemoryGiB,
    maxBytes,
    maxLabel: formatBudgetLabel(maxBytes),
  };
}

export function isLikelyBrowserUnsupportedArchitecture(modelName: string): boolean {
  return /(?:^|[-_])tf[0-9]/i.test(modelName);
}

export function describeBrowserModelBudget(budget: BrowserModelBudget, lang: 'zh-TW' | 'en' = 'zh-TW'): string {
  const device =
    budget.deviceClass === 'mobile'
      ? (lang === 'zh-TW' ? '手機／平板' : 'Phone / tablet')
      : (lang === 'zh-TW' ? '桌機' : 'Desktop');
  const mem =
    budget.deviceMemoryGiB != null
      ? (lang === 'zh-TW' ? ` · 約 ${budget.deviceMemoryGiB} GB RAM` : ` · ~${budget.deviceMemoryGiB} GB RAM`)
      : '';
  return lang === 'zh-TW'
    ? `${device}${mem} · 建議壓縮權重 ≤ ${budget.maxLabel}`
    : `${device}${mem} · suggested compressed weights ≤ ${budget.maxLabel}`;
}
