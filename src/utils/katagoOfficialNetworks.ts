import { isLikelyBrowserUnsupportedArchitecture } from './browserModelBudget';

export const KATAGO_STRONGEST_NETWORK_API = 'https://katagotraining.org/api/networks/get_strongest/';

export type OfficialRecommendKind = 'browser' | 'latest' | 'strong';

export type OfficialNetworkCard = {
  label: string;
  name: string;
  url: string;
  /** Secondary tag (architecture / series); localized at render time when possible. */
  badge?: string;
  /** KaTrain-style primary recommendation marker. */
  recommend?: OfficialRecommendKind;
  uploaded: string;
  size: string;
  sizeBytes?: number;
  /** False when compressed size exceeds this browser's budget. */
  browserLoadable?: boolean;
  /** Transformer / other nets this TF.js port cannot parse. */
  browserUnsupported?: boolean;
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
    Desktop: '桌機',
    Adam: 'Adam',
    'Latest b28': '最新 b28',
    Latest: '最新',
    b28: 'b28',
  };
  return map[badge] ?? badge;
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
  const overBudget = sizeBytes != null && sizeBytes > maxBrowserBytes;
  return {
    label: 'Official strongest',
    name,
    url,
    badge: 'Latest',
    recommend: 'latest',
    uploaded: formatUploadedDate(row.created_at),
    size: sizeBytes != null ? formatSizeLabel(sizeBytes) : '—',
    sizeBytes,
    browserLoadable: !unsupported && !overBudget,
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

/** Apply device budget flags without dropping Download & Load affordances. */
export function withBrowserLoadFlags(
  models: OfficialNetworkCard[],
  maxBrowserBytes: number,
): OfficialNetworkCard[] {
  return models.map((model) => {
    const unsupported =
      model.browserUnsupported === true || isLikelyBrowserUnsupportedArchitecture(model.name);
    const overBudget = model.sizeBytes != null && model.sizeBytes > maxBrowserBytes;
    return {
      ...model,
      browserUnsupported: unsupported,
      browserLoadable: !unsupported && !overBudget,
    };
  });
}
