import type { GameRules, UiDensityId, UiThemeId } from '../types';
import type { UiLanguage } from './uiText';
import { RULES, type RulesDefinition } from './goRules';
import { UI_THEME_OPTIONS } from './uiThemes';
import { LEGACY_GAME_ENCODINGS, type LegacyGameEncoding } from './gameRecordImport';
import {
  POLICY_HEATMAP_METRIC_SELECT_OPTIONS,
  TOP_MOVE_METRIC_SELECT_OPTIONS,
  type PolicyHeatmapMetric,
  type TopMoveMetric,
} from './topMoveMetric';

/** 設定頁／搜尋結果用的繁中標籤。 */
export const SETTINGS_LABEL_ZH: Record<string, string> = {
  'Show Coordinates': '顯示座標',
  'Next Move Preview': '落子預覽',
  'Show Move Numbers': '顯示手數',
  'Show Board Controls': '顯示棋盤控制列',
  'Fuzzy Stone Placement': '棋子自然微偏擺放',
  'Default Board Size': '預設棋盤大小',
  'Default Handicap': '預設讓子',
  'Document language metadata': '介面語系',
  'UI Theme': '介面主題',
  'Board Theme': '棋盤主題',
  'UI Density': '介面密度',
  'Sound Effects': '落子與提子音效',
  'Timer Sound': '計時音效',
  'Main Time (min)': '基本時間（分）',
  'Byo Length (sec)': '讀秒時長（秒）',
  'Byo Periods': '讀秒次數',
  'Minimal Use (sec)': '最短用時（秒）',
  Input: '輸入與操作',
  'Gamepad Navigation': '手把導覽',
  'Touch Haptics': '觸控震動',
  'Confirm Touch Moves': '手機落子二次確認（防誤觸）',
  Rules: '對局規則',
  'Load SGF Rewind': '載入 SGF 時回到開局',
  'Load SGF Fast Analysis': '載入 SGF 時快速分析',
  'GIB / NGF encoding': 'GIB／NGF 編碼',
  'PV Animation Time (sec)': '變化圖動畫時間（秒）',
  'PV Animation Moves': '變化圖動畫手數',
  'Show Children': '顯示分支子節點',
  'Evaluation Dots': '評估圓點',
  'Top Moves (Hints)': 'AI 推薦選點',
  'Analysis Detail (Coach / Pro)': '分析詳細程度',
  'Move Heatmap': '策略熱力圖',
  'Ownership (Territory)': '領地歸屬圖',
  'Evaluation Theme': '評估配色主題',
  'Low Visits Threshold': '低計算量門檻',
  'Primary Label': '主要標籤數值',
  'Secondary Label': '次要標籤數值',
  'Heatmap Metric': '熱力圖指標',
  'Extra Precision': '高小數位精度',
  'Show AI Dots': '顯示 AI 圓點',
  'Save SGF marks (X / square)': '儲存 SGF 標記（X／方塊）',
  'Lock AI details (Play mode)': '對弈模式鎖定 AI 細節',
  'Show Last N Eval Dots': '顯示最近 N 手評估點',
  'Mistake Threshold (Points)': '失誤門檻（目）',
  Strategy: 'AI 策略',
  'Set automatically from handicap': '依讓子自動設定',
  'Search advantage': '搜尋優勢',
  'Kyu Rank': '級位',
  'Strength (c)': '強度（c）',
  'Target Score': '目標目差',
  'Max Pt Lost': '最大掉目',
  'Settled Wt': '安定權重',
  'Opp Fac': '對手係數',
  'Min Visits': '最少計算量',
  'Attach Pen': '靠子懲罰',
  'Tenuki Pen': '脫先懲罰',
  'Opening Moves': '開局手數',
  Override: '覆蓋閾值',
  Weaken: '弱化係數',
  Lower: '下限',
  'Pick N': '抽取個數',
  'Pick Frac': '抽取比例',
  Stddev: '標準差',
  Endgame: '官子階段',
  Threshold: '門檻',
  'Line Wt': '邊線權重',
  'Show what a human would play': '顯示人類可能下法',
  'Player profile': '棋力檔案',
  'Opponent plays': '對手下法',
  'Policy overlay shows': '策略疊層顯示',
  'Human model URL': '人類模型網址',
  'Root Policy Temperature': '根策略溫度',
  'Model URL': '模型網址',
  Backend: '運算後端',
  Visits: '計算量',
  'Fast review depth': '快速覆盤深度',
  'Max Time (ms)': '最長時間（毫秒）',
  'Batch Size': '批次大小',
  'Max Children': '最大子節點數',
  'Top Moves': '顯示前幾手',
  'Wide Root Noise': '根節點寬噪聲',
  'PV Len': '變化圖長度',
  Ownership: '領地歸屬',
  'Reuse Search Tree': '重用搜尋樹',
  'Randomize Symmetry': '隨機對稱',
  'Conservative Pass': '保守虛手',
  'Fill Dame Before Pass': '虛手前先填單官',
  Compact: '緊湊',
  Comfortable: '適中',
  Large: '寬鬆',
  System: '跟隨系統',
  Dark: '深色',
  Kaya: '榧木',
  Studio: '工作室',
  Light: '淺色',
};

export const SETTINGS_HELP_ZH = {
  timerClock:
    'KaTrain 風格計時（先基本時間，再進入讀秒）。僅在對弈模式、且輪到人類時計時。',
  gamepad: '用手把操控覆盤導覽。',
  haptics: '確認落子與滑動手勢時短震回饋。',
  loadFastAnalysis: '載入時用「快速覆盤深度」做快速分析，讓走勢圖／損目盡快填入。',
  legacyEncoding:
    '自動會先試 UTF-8，再試韓文。若姓名亂碼，請改選檔案語言後重新匯入。GIB／NGF 會轉存為 SGF；SGF 本身另有編碼。',
  pvAnimTime: 'KaTrain 風格變化圖動畫速度（0＝關閉動畫）。',
  pvAnimMoves: '動畫一次在棋盤上鋪幾手（0＝一次顯示完整變化）。',
  densityCompact: '更緊湊的列高與較小控制項。',
  densityComfortable: '多數螢幕適用的平衡尺寸。',
  densityLarge: '更大的控制項與文字。',
  themeSystem: '跟隨裝置的淺色／深色偏好。',
  themeNoir: '深石板色搭配翠綠強調。',
  themeKaya: '暖木色調搭配琥珀強調。',
  themeStudio: '冷石墨色搭配天藍強調。',
  themeLight: '紙感淺色搭配海洋藍強調。',
} as const;

const RULES_ZH: Record<GameRules, { label: string; summary: string }> = {
  japanese: { label: '日本規則', summary: '數目法、雙活稅、簡單劫。' },
  korean: { label: '韓國規則', summary: '與日本規則相同：數目法、雙活稅、簡單劫。' },
  chinese: { label: '中國規則', summary: '數子法、簡單劫；每顆讓子白方得 1 目。' },
  aga: { label: 'AGA 規則', summary: '數子法、情境超劫；讓子白方得 N−1 目。' },
  'new-zealand': { label: '紐西蘭規則', summary: '數子法、情境超劫，允許自殺。' },
  'stone-scoring': { label: '古代中國規則', summary: '數子法，每塊活棋課 2 目稅（子數計分）。' },
  'tromp-taylor': { label: 'Tromp-Taylor', summary: '數子法、位置超劫，允許自殺。' },
};

const ENCODING_ZH: Record<LegacyGameEncoding, string> = {
  auto: '自動：先 UTF-8，再韓文',
  'utf-8': 'Unicode（UTF-8）',
  'euc-kr': '韓文（EUC-KR）',
  gb18030: '簡體中文（GBK／GB18030）',
  big5: '繁體中文（Big5）',
  shift_jis: '日文（Shift-JIS）',
  'windows-1252': '西歐（Windows-1252）',
};

const TOP_MOVE_METRIC_ZH: Record<TopMoveMetric, string> = {
  top_move_delta_score: '目差損失',
  top_move_visits: '計算量',
  top_move_score: '目差',
  top_move_winrate: '勝率',
  top_move_delta_winrate: '勝率變化',
  top_move_nothing: '不顯示',
};

const POLICY_HEATMAP_ZH: Record<PolicyHeatmapMetric, string> = {
  policy: '著手機率',
  delta_score: '目差變化',
  delta_winrate: '勝率變化',
};

const BOARD_THEME_ZH: Record<string, { name: string; description: string }> = {
  bamboo: { name: 'KaTrain（經典竹紋）', description: 'KaTrain 原版竹紋棋盤與經典黑白棋子' },
  flat: { name: '扁平配色', description: '單色棋盤，簡約風格' },
  dark: { name: '深色模式', description: '高對比深色棋盤與經典棋子' },
  hikaru: { name: 'Hikaru', description: '動畫風格 SVG 棋子，線條乾淨' },
  'shell-slate': { name: '貝殼與板岩', description: '傳統貝殼白與板岩黑棋子' },
  yunzi: { name: '雲子', description: '中國雲子搭配暖色榧木盤' },
  'happy-stones': { name: '開心棋子', description: '鮮橙棋盤與玻璃感棋子' },
  kifu: { name: '棋譜印刷風', description: '黑白印刷風格的乾淨棋盤' },
  baduktv: { name: 'Baduk TV', description: '轉播風格棋盤與玻璃棋子' },
};

export function tSettingsLabel(english: string, lang: UiLanguage): string {
  if (lang !== 'zh-TW') return english;
  return SETTINGS_LABEL_ZH[english] ?? english;
}

export function localizedRules(def: RulesDefinition, lang: UiLanguage): Pick<RulesDefinition, 'label' | 'summary'> {
  if (lang !== 'zh-TW') return { label: def.label, summary: def.summary };
  return RULES_ZH[def.id] ?? { label: def.label, summary: def.summary };
}

export function localizedRulesOf(rules: GameRules, lang: UiLanguage): Pick<RulesDefinition, 'label' | 'summary'> {
  return localizedRules(RULES[rules] ?? RULES.japanese, lang);
}

export function getUiThemeOptionsLocalized(lang: UiLanguage): Array<{ value: UiThemeId; label: string; description: string }> {
  if (lang !== 'zh-TW') return UI_THEME_OPTIONS;
  const desc: Record<UiThemeId, string> = {
    system: SETTINGS_HELP_ZH.themeSystem,
    noir: SETTINGS_HELP_ZH.themeNoir,
    kaya: SETTINGS_HELP_ZH.themeKaya,
    studio: SETTINGS_HELP_ZH.themeStudio,
    light: SETTINGS_HELP_ZH.themeLight,
  };
  return UI_THEME_OPTIONS.map((option) => ({
    ...option,
    label: SETTINGS_LABEL_ZH[option.label] ?? option.label,
    description: desc[option.value] ?? option.description,
  }));
}

export function getUiDensityOptionsLocalized(
  lang: UiLanguage,
): Array<{ value: UiDensityId; label: string; description: string }> {
  const en = [
    { value: 'compact' as const, label: 'Compact', description: 'Tighter bars and smaller controls.' },
    { value: 'comfortable' as const, label: 'Comfortable', description: 'Balanced sizing for most screens.' },
    { value: 'large' as const, label: 'Large', description: 'Roomier controls and text.' },
  ];
  if (lang !== 'zh-TW') return en;
  return [
    { value: 'compact', label: '緊湊', description: SETTINGS_HELP_ZH.densityCompact },
    { value: 'comfortable', label: '適中', description: SETTINGS_HELP_ZH.densityComfortable },
    { value: 'large', label: '寬鬆', description: SETTINGS_HELP_ZH.densityLarge },
  ];
}

export function getLegacyGameEncodingsLocalized(
  lang: UiLanguage,
): ReadonlyArray<{ value: LegacyGameEncoding; label: string }> {
  if (lang !== 'zh-TW') return LEGACY_GAME_ENCODINGS;
  return LEGACY_GAME_ENCODINGS.map((option) => ({
    value: option.value,
    label: ENCODING_ZH[option.value] ?? option.label,
  }));
}

export function getTopMoveMetricSelectOptionsLocalized(
  lang: UiLanguage,
): Array<{ value: TopMoveMetric; label: string }> {
  if (lang !== 'zh-TW') return TOP_MOVE_METRIC_SELECT_OPTIONS;
  return TOP_MOVE_METRIC_SELECT_OPTIONS.map((option) => ({
    value: option.value,
    label: TOP_MOVE_METRIC_ZH[option.value] ?? option.label,
  }));
}

export function getPolicyHeatmapMetricSelectOptionsLocalized(
  lang: UiLanguage,
): Array<{ value: PolicyHeatmapMetric; label: string }> {
  if (lang !== 'zh-TW') return POLICY_HEATMAP_METRIC_SELECT_OPTIONS;
  return POLICY_HEATMAP_METRIC_SELECT_OPTIONS.map((option) => ({
    value: option.value,
    label: POLICY_HEATMAP_ZH[option.value] ?? option.label,
  }));
}

export function localizeBoardThemeText(
  id: string,
  name: string,
  description: string,
  lang: UiLanguage,
): { name: string; description: string } {
  if (lang !== 'zh-TW') return { name, description };
  return BOARD_THEME_ZH[id] ?? { name, description };
}
