import { describe, expect, it, vi } from 'vitest';
import { MIB } from '../src/utils/browserModelBudget';
import {
  fetchStrongestOfficialNetwork,
  mapStrongestApiNetwork,
  mergeOfficialNetworkCatalog,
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
  });

  it('allows residual nets within the device budget', () => {
    const card = mapStrongestApiNetwork(
      {
        name: 'kata1-b18c384nbt-s9996604416-d4316597426',
        created_at: '2024-05-26T00:00:00Z',
        model_file: 'https://example.test/b18.bin.gz',
        model_file_bytes: 96 * MIB,
      },
      256 * MIB,
    );
    expect(card?.browserLoadable).toBe(true);
    expect(card?.browserUnsupported).toBe(false);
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

  it('returns null when the strongest API is unreachable', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(fetchStrongestOfficialNetwork(256 * MIB, fetchImpl as typeof fetch)).resolves.toBeNull();
  });
});
