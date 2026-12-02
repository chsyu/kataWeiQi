import type { GameNode, GameRules } from '../types';
import { rulesLabel } from './goRules';
import { localizedRulesOf } from './settingsLocale';
import type { UiLanguage } from './uiText';

const formatInfoKomi = (komi: number): string =>
  Number.isInteger(komi) ? String(komi) : String(Number(komi.toFixed(2)));

function localizeRulesetName(name: string): string {
  const map: Record<string, string> = {
    Japanese: '日本規則',
    Chinese: '中國規則',
    Korean: '韓國規則',
    AGA: 'AGA 規則',
    'New Zealand': '紐西蘭規則',
    'Tromp-Taylor': 'Tromp-Taylor',
    'Stone Scoring': '古代中國規則',
    'Ancient Chinese': '古代中國規則',
  };
  return map[name] ?? name;
}

export function formatRootInfoText(opts: {
  rootNode: Pick<GameNode, 'properties'>;
  currentNode: Pick<GameNode, 'gameState' | 'properties'>;
  gameRules: GameRules;
  lang?: UiLanguage;
}): string {
  const lang = opts.lang ?? 'en';
  const isZh = lang === 'zh-TW';
  const rulesRaw = opts.rootNode.properties?.RU?.[0] ?? opts.currentNode.properties?.RU?.[0];
  const rulesFromSgf = typeof rulesRaw === 'string' && rulesRaw.trim() ? rulesRaw.trim() : null;
  const rulesDisplay = rulesFromSgf
    ? (isZh ? localizeRulesetName(rulesFromSgf) : rulesFromSgf)
    : (isZh ? localizedRulesOf(opts.gameRules, lang).label : rulesLabel(opts.gameRules));

  return isZh
    ? `貼目：${formatInfoKomi(opts.currentNode.gameState.komi)}\n規則：${rulesDisplay}\n`
    : `Komi: ${formatInfoKomi(opts.currentNode.gameState.komi)}\nRuleset: ${rulesDisplay}\n`;
}
