import type { BinPropBoardRows, BinPropColor } from './boardRows';
import { BINPROP_GO_MOTIFS, type MotifDefinition } from './motifs/catalog';

export type MotifSupportPosition = {
  boardRows: BinPropBoardRows;
  color: BinPropColor;
};

export type RankedMotif = {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  delta: number;
  positiveTrueRate: number;
  negativeFalseRate: number;
  supportFit: number;
  weightedScore: number;
};

export type InferMotifsResult = {
  selected: RankedMotif[];
  ranked: RankedMotif[];
  qualifyingCount: number;
  usedFallback: boolean;
  errors: Array<{ id: string; name: string; error: string }>;
  supportCounts: { positive: number; negative: number };
};

/**
 * 對齊 BinProp `infer`：以 support_fit × delta 排序，min_fit 預設 0.5，回傳最多 top_k 條。
 */
export function inferMotifs(
  positive: readonly MotifSupportPosition[],
  negative: readonly MotifSupportPosition[],
  options?: {
    topK?: number;
    minFit?: number;
    motifs?: readonly MotifDefinition[];
  },
): InferMotifsResult {
  const topK = options?.topK ?? 3;
  const minFit = options?.minFit ?? 0.5;
  const motifs = options?.motifs ?? BINPROP_GO_MOTIFS;

  if (positive.length === 0 || negative.length === 0) {
    throw new Error('positive 與 negative support 皆不可為空');
  }

  const support = [...positive, ...negative];
  const ranked: RankedMotif[] = [];
  const errors: InferMotifsResult['errors'] = [];

  for (const motif of motifs) {
    if (!(motif.delta > 0) || !Number.isFinite(motif.delta)) continue;
    try {
      const values = support.map((pos) => {
        const value = motif.evaluate(pos.boardRows, pos.color);
        if (typeof value !== 'boolean') {
          throw new Error('motif 必須回傳 boolean');
        }
        return value;
      });
      const positiveValues = values.slice(0, positive.length);
      const negativeValues = values.slice(positive.length);
      const positiveTrueRate = positiveValues.filter(Boolean).length / positiveValues.length;
      const negativeFalseRate = negativeValues.filter((v) => !v).length / negativeValues.length;
      const supportFit = Math.min(positiveTrueRate, negativeFalseRate);
      ranked.push({
        id: motif.id,
        name: motif.name,
        nameZh: motif.nameZh,
        description: motif.description,
        descriptionZh: motif.descriptionZh,
        delta: motif.delta,
        positiveTrueRate,
        negativeFalseRate,
        supportFit,
        weightedScore: supportFit * motif.delta,
      });
    } catch (error) {
      errors.push({
        id: motif.id,
        name: motif.name,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  ranked.sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    if (b.supportFit !== a.supportFit) return b.supportFit - a.supportFit;
    if (b.delta !== a.delta) return b.delta - a.delta;
    return a.name.localeCompare(b.name);
  });

  const qualifying = ranked.filter((item) => item.supportFit >= minFit);
  const selected = qualifying.length > 0 ? qualifying.slice(0, topK) : ranked.slice(0, 1);

  return {
    selected,
    ranked,
    qualifyingCount: qualifying.length,
    usedFallback: selected.length > 0 && qualifying.length === 0,
    errors,
    supportCounts: { positive: positive.length, negative: negative.length },
  };
}
