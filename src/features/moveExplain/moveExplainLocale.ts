import type { UiLanguage } from '../../utils/uiText';
import type { RankedMotif } from './inferMotifs';

export function motifDisplayName(motif: RankedMotif, lang: UiLanguage): string {
  return lang === 'zh-TW' ? motif.nameZh : motif.name;
}

export function motifDisplayDescription(motif: RankedMotif, lang: UiLanguage): string {
  return lang === 'zh-TW' ? motif.descriptionZh : motif.description;
}

/** 棋手可讀的吻合度標示（避免「0% 吻合」當正解）。 */
export function formatMotifFit(motif: RankedMotif, lang: UiLanguage): string {
  const pct = Math.round(motif.supportFit * 100);
  if (lang === 'zh-TW') {
    if (pct >= 80) return `很符合（${pct}%）`;
    if (pct >= 50) return `大致符合（${pct}%）`;
    return `參考（${pct}%）`;
  }
  if (pct >= 80) return `${pct}% strong`;
  if (pct >= 50) return `${pct}% fair`;
  return `${pct}% weak`;
}

export function moveExplainContrastSentence(args: {
  positiveGtp: string;
  negativeGtp: string;
  motif: RankedMotif;
  lang: UiLanguage;
}): string {
  const name = motifDisplayName(args.motif, args.lang);
  if (args.lang === 'zh-TW') {
    return `相對於 ${args.negativeGtp}，下 ${args.positiveGtp} 較能帶出「${name}」這點棋理。`;
  }
  return `Compared with ${args.negativeGtp}, ${args.positiveGtp} better supports “${name}”.`;
}

export function moveExplainFallbackMessage(lang: UiLanguage): string {
  if (lang === 'zh-TW') {
    return '目前這兩手的差異，離線棋理概念還對不太上，暫時無法給出可靠說明。可多看勝率／目差，或換一手對照。';
  }
  return 'These two lines do not match any offline motif reliably yet. Lean on win rate and score, or pick another comparison.';
}
