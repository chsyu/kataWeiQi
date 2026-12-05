import type { AppLocaleId } from '../types';

export type AppLocaleOption = {
  value: AppLocaleId;
  label: string;
  nativeLabel: string;
  htmlLang: string;
  shortLabel?: string; // Compact code shown in the switcher chip; defaults to value.toUpperCase().
};

/** 僅列出實際有 UI 文案的語系（繁體中文／English）。 */
export const APP_LOCALE_OPTIONS: AppLocaleOption[] = [
  { value: 'zh-TW', label: 'Chinese (Traditional)', nativeLabel: '繁體中文', htmlLang: 'zh-Hant', shortLabel: '繁' },
  { value: 'en', label: 'English', nativeLabel: 'English', htmlLang: 'en' },
];

const APP_LOCALE_IDS = new Set<AppLocaleId>(APP_LOCALE_OPTIONS.map((locale) => locale.value));

export function isAppLocaleId(value: unknown): value is AppLocaleId {
  return typeof value === 'string' && APP_LOCALE_IDS.has(value as AppLocaleId);
}

export function getAppLocaleOption(value: AppLocaleId): AppLocaleOption {
  return APP_LOCALE_OPTIONS.find((locale) => locale.value === value) ?? APP_LOCALE_OPTIONS[0]!;
}

export function getAppLocaleHtmlLang(value: AppLocaleId): string {
  return getAppLocaleOption(value).htmlLang;
}

export function getAppLocaleShortLabel(value: AppLocaleId): string {
  const option = getAppLocaleOption(value);
  return option.shortLabel ?? option.value.toUpperCase();
}

function appLocaleFromLanguageTag(languageTag: unknown): AppLocaleId | null {
  if (typeof languageTag !== 'string') return null;
  const normalized = languageTag.trim().toLowerCase().replace('_', '-');
  if (!normalized) return null;
  // 任何中文瀏覽器標籤都對應到繁體中文（簡中未實作獨立介面）。
  if (normalized === 'zh' || normalized.startsWith('zh-')) return 'zh-TW';
  const [baseLanguage] = normalized.split('-');
  if (baseLanguage === 'en') return 'en';
  return null;
}

export function getPreferredAppLocaleId(languageTags?: readonly unknown[]): AppLocaleId {
  const candidates = languageTags ?? (
    typeof navigator === 'undefined'
      ? []
      : [...(navigator.languages ?? []), navigator.language]
  );

  for (const languageTag of candidates) {
    const locale = appLocaleFromLanguageTag(languageTag);
    if (locale) return locale;
  }

  return 'en';
}
