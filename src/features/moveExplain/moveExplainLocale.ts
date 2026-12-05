import type { UiLanguage } from '../../utils/uiText';
import type { RankedMotif } from './inferMotifs';

export function motifDisplayName(motif: RankedMotif, lang: UiLanguage): string {
  return lang === 'zh-TW' ? motif.nameZh : motif.name;
}

export function motifDisplayDescription(motif: RankedMotif, lang: UiLanguage): string {
  return lang === 'zh-TW' ? motif.descriptionZh : motif.description;
}

export function formatMotifFit(motif: RankedMotif, lang: UiLanguage): string {
  const pct = Math.round(motif.supportFit * 100);
  return lang === 'zh-TW' ? `吻合度 ${pct}%` : `${pct}% fit`;
}

export function moveExplainContrastSentence(args: {
  positiveGtp: string;
  negativeGtp: string;
  motif: RankedMotif;
  lang: UiLanguage;
}): string {
  const name = motifDisplayName(args.motif, args.lang);
  if (args.lang === 'zh-TW') {
    return `下 ${args.positiveGtp} 的變化較常出現「${name}」；下 ${args.negativeGtp} 則較少。`;
  }
  return `After ${args.positiveGtp}, “${name}” tends to hold; after ${args.negativeGtp}, it usually does not.`;
}
