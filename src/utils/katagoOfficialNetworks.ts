import { isLikelyBrowserUnsupportedArchitecture } from './browserModelBudget';

export const KATAGO_STRONGEST_NETWORK_API = 'https://katagotraining.org/api/networks/get_strongest/';

export type OfficialNetworkCard = {
  label: string;
  name: string;
  url: string;
  badge?: string;
  uploaded: string;
  size: string;
  sizeBytes?: number;
  downloadAndLoad?: boolean;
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
    uploaded: formatUploadedDate(row.created_at),
    size: sizeBytes != null ? formatSizeLabel(sizeBytes) : '—',
    sizeBytes,
    downloadAndLoad: false,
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
