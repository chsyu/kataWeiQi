import { describe, expect, it } from 'vitest';
import {
  KATRAIN_AI_STRENGTH_PRESETS,
  KATRAIN_KOMI_PRESETS,
  formatAiBadgeLabel,
  formatKaTrainRankLabel,
  getActiveStrengthPresetId,
  settingsForStrengthPreset,
  stepKomi,
} from '../src/utils/playerSetup';

describe('playerSetup (KaTrain 風格棋力與執子輔助)', () => {
  it('可正確格式化級位與段位（支援繁體中文與英語）', () => {
    expect(formatKaTrainRankLabel(10, 'zh-TW')).toBe('10級');
    expect(formatKaTrainRankLabel(0, 'zh-TW')).toBe('1段');
    expect(formatKaTrainRankLabel(-4, 'zh-TW')).toBe('5段');
    expect(formatKaTrainRankLabel(10, 'en')).toBe('10k');
    expect(formatKaTrainRankLabel(-2, 'en')).toBe('3d');
  });

  it('可正確產生 AI 棋力徽章文字', () => {
    expect(formatAiBadgeLabel('rank', 5, 'zh-TW')).toBe('AI 5級');
    expect(formatAiBadgeLabel('rank', -2, 'en')).toBe('AI 3d');
    expect(formatAiBadgeLabel('default', 4, 'zh-TW')).toBe('AI 最強');
    expect(formatAiBadgeLabel('default', 4, 'en')).toBe('AI Max');
  });

  it('可比對目前棋力設定對應的預設檔位並產出 updateSettings 物件', () => {
    expect(getActiveStrengthPresetId('default', 4)).toBe('strongest');
    expect(getActiveStrengthPresetId('rank', 5)).toBe('5k');
    expect(getActiveStrengthPresetId('rank', -4)).toBe('5d');

    const strongest = KATRAIN_AI_STRENGTH_PRESETS.find((p) => p.id === 'strongest')!;
    expect(settingsForStrengthPreset(strongest)).toEqual({ aiStrategy: 'default' });

    const dan3 = KATRAIN_AI_STRENGTH_PRESETS.find((p) => p.id === '3d')!;
    expect(settingsForStrengthPreset(dan3)).toEqual({ aiStrategy: 'rank', aiRankKyu: -2 });
  });

  it('提供常用貼目預設並可安全以 0.5 目為步進調整貼目', () => {
    expect(KATRAIN_KOMI_PRESETS).toEqual([0, 0.5, 5.5, 6.5, 7.5]);
    expect(stepKomi(6.5, 0.5)).toBe(7);
    expect(stepKomi(6.5, -0.5)).toBe(6);
    expect(stepKomi(150, 0.5)).toBe(150);
    expect(stepKomi(-150, -0.5)).toBe(-150);
  });
});
