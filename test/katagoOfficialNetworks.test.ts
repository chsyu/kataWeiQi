import { describe, expect, it, vi } from 'vitest';
import { MIB } from '../src/utils/browserModelBudget';
import {
  describeOfficialLoadBlock,
  fetchStrongestOfficialNetwork,
  isCorsBlockedModelHost,
  localizeOfficialRecommend,
  mapStrongestApiNetwork,
  mergeOfficialNetworkCatalog,
  withBrowserLoadFlags,
} from '../src/utils/katagoOfficialNetworks';

describe('katagoOfficialNetworks', () => {
  it('marks transformer strongest nets as unsupported for this browser engine', () => {
    const card = mapStrongestApiNetwork(
      {
        name: 'kata1-tf36c2992x256x16xh2-s61601280-d20807154',
        created_at: '2026-03-01T12:00:00Z',
        model_file: 'https://example.test/tf.bin.gz',
        model_file_bytes: 262 * MIB,
      },
      1024 * MIB,
    );
    expect(card).toMatchObject({
      browserUnsupported: true,
      browserLoadable: false,
      badge: 'Latest',
      uploaded: '2026-03-01',
    });
    expect(card?.recommend).toBeUndefined();
  });

  it('detects katagotraining.org hosts as CORS-blocked for in-page fetch', () => {
    expect(isCorsBlockedModelHost('https://media.katagotraining.org/uploaded/x.bin.gz')).toBe(true);
    expect(isCorsBlockedModelHost('https://github.com/lightvector/KataGo/releases/download/v1/x.bin.gz')).toBe(false);
  });

  it('refuses browser one-click for CORS hosts even when size fits', () => {
    const card = mapStrongestApiNetwork(
      {
        name: 'kata1-b18c384nbt-s9996604416-d4316597426',
        created_at: '2024-05-26T00:00:00Z',
        model_file: 'https://media.katagotraining.org/uploaded/networks/models/kata1/b18.bin.gz',
        model_file_bytes: 96 * MIB,
      },
      256 * MIB,
    );
    expect(card?.corsBlocked).toBe(true);
    expect(card?.browserLoadable).toBe(false);
    expect(card?.recommend).toBeUndefined();
    expect(describeOfficialLoadBlock(card!, '200 MB', 'zh-TW')).toContain('CORS');
  });

  it('merges get_strongest ahead of builtins without duplicating names', () => {
    const strongest = mapStrongestApiNetwork(
      {
        name: 'shared-name',
        model_file: 'https://example.test/new.bin.gz',
        model_file_bytes: 10,
      },
      256 * MIB,
    )!;
    const merged = mergeOfficialNetworkCatalog(
      [
        {
          label: 'Old',
          name: 'shared-name',
          url: 'https://example.test/old.bin.gz',
          uploaded: '2020-01-01',
          size: '1 MB',
          source: 'builtin',
        },
        {
          label: 'Other',
          name: 'other',
          url: 'https://example.test/other.bin.gz',
          uploaded: '2020-01-01',
          size: '1 MB',
          source: 'builtin',
        },
      ],
      strongest,
    );
    expect(merged[0]?.url).toBe('https://example.test/new.bin.gz');
    expect(merged).toHaveLength(2);
  });

  it('localizes KaTrain-style recommend labels', () => {
    expect(localizeOfficialRecommend('browser', 'zh-TW')).toBe('瀏覽器推薦');
    expect(localizeOfficialRecommend('latest', 'zh-TW')).toBe('最新');
    expect(localizeOfficialRecommend('strong', 'zh-TW')).toBe('強力推薦');
  });

  it('caps practical browser load and strips misleading recommends', () => {
    const flagged = withBrowserLoadFlags(
      [
        {
          label: 'Huge',
          name: 'huge-b40',
          url: 'https://media.katagotraining.org/uploaded/huge.bin.gz',
          uploaded: '2026-01-01',
          size: '~824 MB',
          sizeBytes: 824 * MIB,
          recommend: 'strong',
          source: 'builtin',
        },
      ],
      1024 * MIB,
    );
    expect(flagged[0]?.browserLoadable).toBe(false);
    expect(flagged[0]?.corsBlocked).toBe(true);
    expect(flagged[0]?.recommend).toBeUndefined();
  });

  it('returns null when the strongest API is unreachable', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(fetchStrongestOfficialNetwork(256 * MIB, fetchImpl as typeof fetch)).resolves.toBeNull();
  });
});
