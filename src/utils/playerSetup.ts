import type { AppLocaleId, GameSettings } from '../types';
import { resolveUiLanguage } from './uiText';

export interface AiStrengthPreset {
  id: string;
  labelZh: string;
  labelEn: string;
  aiStrategy: GameSettings['aiStrategy'];
  aiRankKyu?: number;
}

/**
 * KaTrain 風格常用 AI 棋力快速檔位（對應 KaTrain 校準段級位刻度）：
 * - kyu > 0 表示級位（例如 10 -> 10k, 1 -> 1k）
 * - kyu <= 0 表示段位（0 -> 1d, -2 -> 3d, -4 -> 5d, -8 -> 9d）
 * - 'default' 表示 KataGo 完整棋力（無刻意讓步）
 */
export const KATRAIN_AI_STRENGTH_PRESETS: readonly AiStrengthPreset[] = [
  { id: '15k', labelZh: '15級', labelEn: '15k', aiStrategy: 'rank', aiRankKyu: 15 },
  { id: '10k', labelZh: '10級', labelEn: '10k', aiStrategy: 'rank', aiRankKyu: 10 },
  { id: '5k', labelZh: '5級', labelEn: '5k', aiStrategy: 'rank', aiRankKyu: 5 },
  { id: '1k', labelZh: '1級', labelEn: '1k', aiStrategy: 'rank', aiRankKyu: 1 },
  { id: '1d', labelZh: '1段', labelEn: '1d', aiStrategy: 'rank', aiRankKyu: 0 },
  { id: '3d', labelZh: '3段', labelEn: '3d', aiStrategy: 'rank', aiRankKyu: -2 },
  { id: '5d', labelZh: '5段', labelEn: '5d', aiStrategy: 'rank', aiRankKyu: -4 },
  { id: '9d', labelZh: '9段', labelEn: '9d', aiStrategy: 'rank', aiRankKyu: -8 },
  { id: 'strongest', labelZh: '最強 KataGo', labelEn: 'Max KataGo', aiStrategy: 'default' },
];

/** 將 KaTrain 的 aiRankKyu 數字轉為簡短段級位標籤（如 "4級" / "3段" 或 "4k" / "3d"）。 */
export function formatKaTrainRankLabel(kyu: number, appLocale?: AppLocaleId): string {
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const rounded = Math.round(kyu);
  if (rounded >= 1) {
    return isEn ? `${rounded}k` : `${rounded}級`;
  }
  const dan = 1 - rounded;
  return isEn ? `${dan}d` : `${dan}段`;
}

/** 取得目前 AI 棋力的精簡顯示文字，供主畫面黑／白玩家卡片徽章使用。 */
export function formatAiBadgeLabel(
  aiStrategy: GameSettings['aiStrategy'],
  aiRankKyu: number,
  appLocale?: AppLocaleId,
): string {
  const isEn = resolveUiLanguage(appLocale) === 'en';
  if (aiStrategy === 'rank') {
    return `AI ${formatKaTrainRankLabel(aiRankKyu, appLocale)}`;
  }
  if (aiStrategy === 'default') {
    return isEn ? 'AI Max' : 'AI 最強';
  }
  if (aiStrategy === 'human') {
    return isEn ? 'AI Human' : 'AI 人類風';
  }
  return `AI ${aiStrategy}`;
}

/** 找出目前設定最符合的快速棋力預設 ID。 */
export function getActiveStrengthPresetId(
  aiStrategy: GameSettings['aiStrategy'],
  aiRankKyu: number,
): string | null {
  if (aiStrategy === 'default') return 'strongest';
  if (aiStrategy !== 'rank') return null;

  let bestId: string | null = null;
  let bestDiff = Infinity;
  for (const preset of KATRAIN_AI_STRENGTH_PRESETS) {
    if (preset.aiStrategy !== 'rank' || preset.aiRankKyu === undefined) continue;
    const diff = Math.abs(preset.aiRankKyu - aiRankKyu);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestId = preset.id;
    }
  }
  return bestDiff <= 0.5 ? bestId : null;
}

/** 將選取的快速棋力預設轉為 `updateSettings` 所需的設定片段。 */
export function settingsForStrengthPreset(preset: AiStrengthPreset): Partial<GameSettings> {
  if (preset.aiStrategy === 'rank' && preset.aiRankKyu !== undefined) {
    return { aiStrategy: 'rank', aiRankKyu: preset.aiRankKyu };
  }
  return { aiStrategy: preset.aiStrategy };
}

/** 常用貼目快速預設（涵蓋死活題/讓子 0、日本 6.5、中國 7.5 與常見變化）。 */
export const KATRAIN_KOMI_PRESETS: readonly number[] = [0, 0.5, 5.5, 6.5, 7.5];

/** 依步進值調整貼目並限制在合理範圍（-150 ~ 150），保留一位小數精度避免浮點誤差。 */
export function stepKomi(current: number, delta: number): number {
  const safeCurrent = Number.isFinite(current) ? current : 6.5;
  const next = Math.round((safeCurrent + delta) * 2) / 2;
  return Math.max(-150, Math.min(150, Number(next.toFixed(1))));
}
