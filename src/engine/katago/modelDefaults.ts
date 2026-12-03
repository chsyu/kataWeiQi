/**
 * Browser-practical strong network.
 *
 * media.katagotraining.org does not send CORS (or CORP) headers, so the engine
 * worker cannot `fetch` those weights from a cross-origin page — especially with
 * COEP require-corp. Selecting that remote URL as the live model only produces
 * `TypeError: Failed to fetch` during analysis.
 *
 * The app therefore serves a same-origin b18 under {@link KATAGO_RECOMMENDED_MODEL_PATH},
 * fetched at build/dev time from GitHub Releases (which curl/CI can reach). The
 * historical training.org URL is kept only for migration of saved settings and
 * as a manual browser-download option in the official list.
 */
export const KATAGO_RECOMMENDED_MODEL_NAME = 'b18c384nbt-uec';
export const KATAGO_RECOMMENDED_MODEL_PATH = 'models/b18c384nbt-uec.bin.gz';
export const KATAGO_RECOMMENDED_MODEL_URL =
  'https://github.com/lightvector/KataGo/releases/download/v1.12.1/b18c384nbt-uec.bin.gz';
export const KATAGO_RECOMMENDED_MODEL_UPLOADED = '2023-01-08';
export const KATAGO_RECOMMENDED_MODEL_SIZE = '~93 MB';

/** Former "Strong b18" remote URL that browsers cannot fetch for analysis. */
export const KATAGO_LEGACY_REMOTE_B18_MODEL_URL =
  'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b18c384nbt-s9996604416-d4316597426.bin.gz';
export const KATAGO_LEGACY_REMOTE_B18_MODEL_NAME = 'kata1-b18c384nbt-s9996604416-d4316597426';
export const KATAGO_LEGACY_REMOTE_B18_MODEL_UPLOADED = '2024-05-26';
export const KATAGO_LEGACY_REMOTE_B18_MODEL_SIZE = '~96 MB';

export const KATAGO_SMALL_MODEL_PATH = 'models/katago-small.bin.gz';
export const KATAGO_SMALL_MODEL_NAME = 'g170-b6c96-s175395328-d26788732';

const modelBasename = (value: string): string => {
  let name = value.trim().split(/[?#]/)[0]?.split('/').pop() ?? '';
  try {
    name = decodeURIComponent(name);
  } catch {
    /* Keep malformed names literal. */
  }
  return name.replace(/\.(?:bin|txt)(?:\.gz)?$/i, '');
};

/** Recognize the shipped test network by filename or its loaded model name. */
export function isSmallKataGoModel(modelUrl?: string | null, modelName?: string | null): boolean {
  return [modelUrl, modelName].some((value) => {
    if (!value) return false;
    const name = modelBasename(value);
    return name === 'katago-small' || name === KATAGO_SMALL_MODEL_NAME;
  });
}

/** Same-origin / bundled strong b18 used by the「強力 b18」control. */
export function isBundledRecommendedB18Model(modelUrl?: string | null, modelName?: string | null): boolean {
  return [modelUrl, modelName].some((value) => {
    if (!value) return false;
    const name = modelBasename(value);
    return name === KATAGO_RECOMMENDED_MODEL_NAME || name === 'b18c384nbt-uec';
  });
}

/**
 * Remote URLs that look like a "strong b18" choice but cannot be loaded by the
 * worker (CORS / COEP). Saved settings holding these should be remapped to the
 * same-origin recommended path once it is available.
 */
export function isRemoteRecommendedModelUrl(modelUrl?: string | null): boolean {
  const value = modelUrl?.trim();
  if (!value) return false;
  if (value === KATAGO_RECOMMENDED_MODEL_URL || value === KATAGO_LEGACY_REMOTE_B18_MODEL_URL) {
    return true;
  }
  // Match either network by filename even if the host/path differs slightly.
  return /(?:^|[\\/])(?:b18c384nbt-uec|kata1-b18c384nbt-s9996604416-d4316597426)(?:\.bin(?:\.gz)?)?(?:[?#]|$)/i.test(
    value,
  ) && /^https?:\/\//i.test(value);
}

// KataGo's human SL net (v1.15+): a second model that predicts how a human of a
// given rank would play, rather than the strongest move.
export const KATAGO_HUMAN_MODEL_NAME = 'b18c384nbt-humanv0';
export const KATAGO_HUMAN_MODEL_URL =
  'https://github.com/lightvector/KataGo/releases/download/v1.15.0/b18c384nbt-humanv0.bin.gz';
export const KATAGO_HUMAN_MODEL_SIZE = '~99 MB';
