import type { GameRules } from '../types';
import { rulesLabel } from './goRules';
import { localizedRulesOf } from './settingsLocale';
import type { UiLanguage } from './uiText';

export type SgfRootProperties = Record<string, string[] | undefined>;

export type GameInfoDetail = {
  key: 'EV' | 'RO' | 'DT' | 'PC' | 'RE' | 'TM' | 'OT';
  label: string;
  value: string;
};

export type GameInfoLink = {
  href: string;
  sourceKey: GameInfoDetail['key'];
  sourceLabel: string;
};

/**
 * Read in the order a game is normally cited: event and round, then when and
 * where, then how it ended and what clock it was played on.
 *
 * `RO` and `OT` were the two the file kept and the panel never showed. Both are
 * written back out on export, so a game arrived, was edited and re-saved with a
 * round and a byo-yomi setting its owner could not see -- and `OT` sat right
 * beside a `TM` that was on screen, which is how it was noticed.
 */
const detailFieldLabelsEn: Array<{ key: GameInfoDetail['key']; label: string }> = [
  { key: 'EV', label: 'Event' },
  { key: 'RO', label: 'Round' },
  { key: 'DT', label: 'Date' },
  { key: 'PC', label: 'Place' },
  { key: 'RE', label: 'Result' },
  { key: 'TM', label: 'Time' },
  { key: 'OT', label: 'Overtime' },
];

const detailFieldLabelsZh: Array<{ key: GameInfoDetail['key']; label: string }> = [
  { key: 'EV', label: '賽事' },
  { key: 'RO', label: '輪次' },
  { key: 'DT', label: '日期' },
  { key: 'PC', label: '地點' },
  { key: 'RE', label: '結果' },
  { key: 'TM', label: '用時' },
  { key: 'OT', label: '讀秒' },
];

const HTTP_URL_RE = /https?:\/\/[^\s<>"']+/i;
const TRAILING_URL_PUNCTUATION_RE = /[\]),.;:!?]+$/;

export const readRootInfoValue = (rootProps: SgfRootProperties, key: string): string =>
  rootProps[key]?.[0]?.trim() ?? '';

export const formatGameInfoPlayer = (name: string, rank: string, fallback: string): string => {
  const displayName = name.trim() || fallback;
  const displayRank = rank.trim();
  return displayRank ? `${displayName} (${displayRank})` : displayName;
};

export const formatGameInfoTitle = (
  rootProps: SgfRootProperties,
  lang: UiLanguage = 'en',
): string => {
  const zh = lang === 'zh-TW';
  const gameName = readRootInfoValue(rootProps, 'GN');
  if (gameName) return gameName;

  const blackName = readRootInfoValue(rootProps, 'PB');
  const whiteName = readRootInfoValue(rootProps, 'PW');
  if (blackName || whiteName) {
    const blackFallback = zh ? '黑' : 'Black';
    const whiteFallback = zh ? '白' : 'White';
    return zh
      ? `${blackName || blackFallback} 對 ${whiteName || whiteFallback}`
      : `${blackName || blackFallback} vs ${whiteName || whiteFallback}`;
  }

  return readRootInfoValue(rootProps, 'EV') || (zh ? '未命名對局' : 'Untitled game');
};

export const formatRulesLabel = (rules: GameRules, lang: UiLanguage = 'en'): string =>
  lang === 'zh-TW' ? localizedRulesOf(rules, lang).label : rulesLabel(rules);

export const formatKomiLabel = (komi: number): string =>
  Number.isFinite(komi) ? String(Number(komi.toFixed(2))) : '6.5';

export const getVisibleGameInfoDetails = (
  rootProps: SgfRootProperties,
  lang: UiLanguage = 'en',
): GameInfoDetail[] => {
  const labels = lang === 'zh-TW' ? detailFieldLabelsZh : detailFieldLabelsEn;
  return labels.flatMap(({ key, label }) => {
    const value = readRootInfoValue(rootProps, key);
    return value ? [{ key, label, value }] : [];
  });
};

export const getFirstGameInfoLink = (
  rootProps: SgfRootProperties,
  lang: UiLanguage = 'en',
): GameInfoLink | null => {
  for (const detail of getVisibleGameInfoDetails(rootProps, lang)) {
    const match = detail.value.match(HTTP_URL_RE);
    const rawHref = match?.[0]?.replace(TRAILING_URL_PUNCTUATION_RE, '');
    if (!rawHref) continue;

    try {
      const parsed = new URL(rawHref);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      return {
        href: parsed.href,
        sourceKey: detail.key,
        sourceLabel: detail.label,
      };
    } catch {
      // Ignore malformed metadata links and keep rendering the plain text value.
    }
  }

  return null;
};

export const hasGameInfoMetadata = (rootProps: SgfRootProperties): boolean =>
  Boolean(
    readRootInfoValue(rootProps, 'GN') ||
      readRootInfoValue(rootProps, 'PB') ||
      readRootInfoValue(rootProps, 'PW') ||
      readRootInfoValue(rootProps, 'BR') ||
      readRootInfoValue(rootProps, 'WR') ||
      Number.parseInt(readRootInfoValue(rootProps, 'HA'), 10) > 0 ||
      getVisibleGameInfoDetails(rootProps).length > 0
  );