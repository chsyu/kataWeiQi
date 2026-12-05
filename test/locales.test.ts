import { describe, expect, it } from 'vitest';
import {
  APP_LOCALE_OPTIONS,
  getAppLocaleHtmlLang,
  getAppLocaleOption,
  getAppLocaleShortLabel,
  getPreferredAppLocaleId,
  isAppLocaleId,
} from '../src/utils/locales';

describe('app locales', () => {
  it('僅提供實際可用的繁體中文與英語', () => {
    expect(APP_LOCALE_OPTIONS.map((locale) => locale.value)).toEqual(['zh-TW', 'en']);
    expect(getAppLocaleHtmlLang('zh-TW')).toBe('zh-Hant');
    expect(getAppLocaleHtmlLang('en')).toBe('en');
    expect(getAppLocaleShortLabel('zh-TW')).toBe('繁');
    expect(getAppLocaleShortLabel('en')).toBe('EN');
    expect(getAppLocaleOption('zh-TW').nativeLabel).toBe('繁體中文');
    expect(getAppLocaleOption('en').nativeLabel).toBe('English');
  });

  it('validates persisted locale ids defensively', () => {
    expect(isAppLocaleId('en')).toBe(true);
    expect(isAppLocaleId('zh-TW')).toBe(true);
    expect(isAppLocaleId('ja')).toBe(false);
    expect(isAppLocaleId('zh')).toBe(false);
    expect(isAppLocaleId('pt')).toBe(false);
    expect(isAppLocaleId('nl')).toBe(false);
    expect(isAppLocaleId(null)).toBe(false);
  });

  it('chooses the first supported browser language before falling back to English', () => {
    expect(getPreferredAppLocaleId(['fr-CA', 'en-US'])).toBe('en');
    expect(getPreferredAppLocaleId(['pt-BR', 'zh-TW'])).toBe('zh-TW');
    expect(getPreferredAppLocaleId(['zh-CN'])).toBe('zh-TW');
    expect(getPreferredAppLocaleId(['zh-HK'])).toBe('zh-TW');
    expect(getPreferredAppLocaleId(['nl-NL', 'zh-TW'])).toBe('zh-TW');
    expect(getPreferredAppLocaleId(['de_DE'])).toBe('en');
    expect(getPreferredAppLocaleId(['', null, 'nl-NL'])).toBe('en');
  });
});
