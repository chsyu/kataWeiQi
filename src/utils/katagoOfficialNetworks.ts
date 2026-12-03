import { isLikelyBrowserUnsupportedArchitecture, MIB } from './browserModelBudget';

export const KATAGO_STRONGEST_NETWORK_API = 'https://katagotraining.org/api/networks/get_strongest/';

/**
 * Even on high-RAM desktops, TF.js + WebGPU cannot safely hold the decompressed
 * form of very large residual nets. Cap "Download & Load" below the raw disk budget.
 */
export const PRACTICAL_BROWSER_MODEL_MAX_BYTES = 200 * MIB;

export type OfficialRecommendKind = 'browser' | 'latest' | 'strong';

export type OfficialNetworkCard = {
  label: string;
  name: string;
  url: string;
  /** Secondary tag (architecture / series); localized at render time when possible. */
  badge?: string;
  /** KaTrain-style primary recommendation marker (browser-safe picks only). */
  recommend?: OfficialRecommendKind;
  uploaded: string;
  size: string;
  sizeBytes?: number;
  /** False when compressed size exceeds this browser's practical budget. */
  browserLoadable?: boolean;
  /** Transformer / other nets this TF.js port cannot parse. */
  browserUnsupported?: boolean;
  /**
   * Host is known to block cross-origin `fetch` (no CORS / CORP), so
   * in-page「下載並載入」cannot work — open download + local file pick instead.
   */
  corsBlocked?: boolean;
  source?: 'api' | 'builtin';
};

type StrongestApiRow = {
  name?: string;
  created_at?: string;
  model_file?: string;
  model_file_bytes?: number;
};

const formatSizeLabel = (bytes: number): string => {
  const mb = bytes / (1024 * 1024);
  if (mb >= 100) return `~${Math.round(mb)} MB`;
  return `~${mb.toFixed(0)} MB`;
};

const formatUploadedDate = (iso: string | undefined): string => {
  if (!iso) return '';
  const day = iso.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : iso;
};

/** Hosts that historically refuse browser engine fetches (CORS / COEP). */
export function isCorsBlockedModelHost(url: string): boolean {
  try {
    const host = new URL(url, 'https://web-katrain.invalid').hostname.toLowerCase();
    return (
      host === 'media.katagotraining.org' ||
      host.endsWith('.katagotraining.org') ||
      host === 'katagotraining.org'
    );
  } catch {
    return false;
  }
}

export function localizeOfficialRecommend(
  kind: OfficialRecommendKind | undefined,
  lang: 'zh-TW' | 'en',
): string | null {
  if (!kind) return null;
  if (lang === 'zh-TW') {
    if (kind === 'browser') return '瀏覽器推薦';
    if (kind === 'latest') return '最新';
    return '強力推薦';
  }
  if (kind === 'browser') return 'Browser pick';
  if (kind === 'latest') return 'Latest';
  return 'Strong pick';
}

export function localizeOfficialBadge(badge: string | undefined, lang: 'zh-TW' | 'en'): string | null {
  if (!badge) return null;
  if (lang !== 'zh-TW') return badge;
  const map: Record<string, string> = {
    Recommended: '推薦',
    Manual: '手動',
    Desktop: '桌機專用',
    Adam: 'Adam',
    'Latest b28': '最新 b28',
    Latest: '最新',
    b28: 'b28',
  };
  return map[badge] ?? badge;
}

export function describeOfficialLoadBlock(
  model: Pick<OfficialNetworkCard, 'name' | 'size' | 'browserUnsupported' | 'browserLoadable' | 'corsBlocked'>,
  maxLabel: string,
  lang: 'zh-TW' | 'en',
): string | null {
  if (model.browserUnsupported) {
    return lang === 'zh-TW'
      ? `「${model.name}」架構目前瀏覽器引擎無法解析，請改用桌面版 KataGo／KaTrain，或選「瀏覽器推薦」的 b18。`
      : `"${model.name}" is not supported by this browser engine. Use desktop KataGo / KaTrain, or the browser-recommended b18.`;
  }
  if (model.corsBlocked) {
    return lang === 'zh-TW'
      ? `無法直接「下載並載入」：遠端主機（katagotraining.org）因 CORS 不允許瀏覽器抓取。「${model.name}」請改「另開下載」後用「選擇本機權重檔」；若檔案過大請用桌面版。iPhone 一鍵請用「瀏覽器推薦」的本機 b18。`
      : `Cannot Download & Load directly: katagotraining.org blocks browser fetch (CORS). For "${model.name}", use Open download then Choose local weights; oversized nets need desktop KataGo. On iPhone, use the browser-recommended local b18.`;
  }
  if (model.browserLoadable === false) {
    return lang === 'zh-TW'
      ? `「${model.name}」（${model.size}）超過此瀏覽器可安全載入的範圍（建議 ≤ ${maxLabel}）。請改用較小權重或桌面版 KataGo／KaTrain。`
      : `"${model.name}" (${model.size}) is too large for safe browser load (suggested ≤ ${maxLabel}). Prefer a smaller net or desktop KataGo / KaTrain.`;
  }
  return null;
}

export function mapStrongestApiNetwork(
  row: StrongestApiRow,
  maxBrowserBytes: number,
): OfficialNetworkCard | null {
  const name = row.name?.trim();
  const url = row.model_file?.trim();
  if (!name || !url) return null;
  const sizeBytes = typeof row.model_file_bytes === 'number' ? row.model_file_bytes : undefined;
  const unsupported = isLikelyBrowserUnsupportedArchitecture(name);
  const corsBlocked = isCorsBlockedModelHost(url);
  const effectiveMax = Math.min(maxBrowserBytes, PRACTICAL_BROWSER_MODEL_MAX_BYTES);
  const overBudget = sizeBytes != null && sizeBytes > effectiveMax;
  return {
    label: 'Official strongest',
    name,
    url,
    badge: 'Latest',
    // "最新" is informational only — never imply browser one-click for CORS/huge nets.
    recommend: !corsBlocked && !unsupported && !overBudget ? 'latest' : undefined,
    uploaded: formatUploadedDate(row.created_at),
    size: sizeBytes != null ? formatSizeLabel(sizeBytes) : '—',
    sizeBytes,
    corsBlocked,
    browserLoadable: !unsupported && !overBudget && !corsBlocked,
    browserUnsupported: unsupported,
    source: 'api',
  };
}

export async function fetchStrongestOfficialNetwork(
  maxBrowserBytes: number,
  fetchImpl: typeof fetch = fetch,
): Promise<OfficialNetworkCard | null> {
  try {
    const res = await fetchImpl(KATAGO_STRONGEST_NETWORK_API, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as StrongestApiRow;
    return mapStrongestApiNetwork(json, maxBrowserBytes);
  } catch {
    return null;
  }
}

export function mergeOfficialNetworkCatalog(
  builtin: OfficialNetworkCard[],
  strongest: OfficialNetworkCard | null,
): OfficialNetworkCard[] {
  if (!strongest) return builtin;
  const withoutDup = builtin.filter(
    (row) => row.name !== strongest.name && row.url !== strongest.url,
  );
  return [strongest, ...withoutDup];
}

/** Apply device budget + CORS flags; strip browser recommends that cannot one-click load. */
export function withBrowserLoadFlags(
  models: OfficialNetworkCard[],
  maxBrowserBytes: number,
): OfficialNetworkCard[] {
  const effectiveMax = Math.min(maxBrowserBytes, PRACTICAL_BROWSER_MODEL_MAX_BYTES);
  return models.map((model) => {
    const unsupported =
      model.browserUnsupported === true || isLikelyBrowserUnsupportedArchitecture(model.name);
    const corsBlocked = model.corsBlocked === true || isCorsBlockedModelHost(model.url);
    const overBudget = model.sizeBytes != null && model.sizeBytes > effectiveMax;
    const browserLoadable = !unsupported && !overBudget && !corsBlocked;
    const recommend =
      model.recommend === 'browser' || (browserLoadable && model.recommend)
        ? model.recommend
        : undefined;
    return {
      ...model,
      corsBlocked,
      browserUnsupported: unsupported,
      browserLoadable,
      recommend,
    };
  });
}
