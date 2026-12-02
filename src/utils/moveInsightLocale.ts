import type { MoveInsight, MoveInsightCoach, MoveInsightTone } from './moveInsight';
import type { UiLanguage } from './uiText';

const LABEL_ZH: Record<string, string> = {
  Stretch: '長',
  Turn: '拐',
  'Mouth Shape': '嘴形',
  'Table Shape': '桌形',
  'Tippy Table': '歪桌形',
  Trapezium: '梯形',
  Diamond: '菱形',
  Square: '方形',
  'Throwing Star': '風車',
  Parallelogram: '平行四邊形',
  "Dog’s Head": '狗頭',
  "Horse’s Head": '馬頭',
  'Big Bulge': '大鼓',
  Capture: '提子',
  Atari: '打吃',
  'Self-atari': '自殺打吃',
  Suicide: '自殺手',
  'Empty triangle': '空三角',
  'Bamboo joint': '雙',
  "Tiger's mouth": '虎口',
  Cut: '挖斷',
  Hane: '扳',
  Wedge: '挖',
  'Shoulder hit': '肩衝',
  Attachment: '靠',
  'Diagonal (kosumi)': '尖',
  'One-point jump': '一間跳',
  'Two-point jump': '二間跳',
  'Small knight': '小飛',
  'Large knight': '大飛',
  'Diagonal jump': '大斜',
  Connect: '接',
  Fill: '補',
  'Low approach': '低掛',
  'High approach': '高掛',
  'Low enclosure': '小飛守角',
  'High enclosure': '大飛守角',
  'Side star point': '邊星',
  'Center-area move': '中央著手',
  '3-3 Point Invasion': '三三入侵',
  'Low Chinese Opening': '低中國流',
  'High Chinese Opening': '高中國流',
  'Orthodox Opening': '正統佈局',
  'Enclosure Opening': '守角開局',
  'Kobayashi Opening': '小林流',
  'Small Chinese Opening': '迷你中國流',
  'Micro Chinese Opening': '超迷你中國流',
  'Sanrensei Opening': '三連星',
  'Nirensei Opening': '二連星',
  'Shūsaku Opening': '秀策流',
  Pass: '虛手',
};

const TONE_ZH: Record<MoveInsightTone, string> = {
  corner: '角',
  side: '邊',
  center: '中央',
  pass: '虛手',
  tactical: '戰術',
  neutral: '一般',
};

const CHECK_ZH: Record<string, string> = {
  Connection: '連絡',
  'Eye shape': '眼形',
  Efficiency: '效率',
  'Wall direction': '厚壁方向',
  Timing: '時機',
  'Ladder breaks': '引徵',
  'Framework plan': '模樣計畫',
  'Invasion points': '入侵點',
  'Direction of play': '行棋方向',
  'Endgame left?': '還有收官？',
  'Ko threats?': '有劫材？',
  'Life and death?': '死活？',
  Sente: '先手',
  Snapback: '接不歸',
  Ko: '劫',
  'Escape route': '逃路',
  Net: '網',
  Liberties: '氣',
  Ladder: '征子',
  Ruleset: '規則',
  Import: '匯入',
  Legality: '合法性',
  'Cut point': '斷點',
  Alternative: '替代手段',
  'Cut resistance': '防斷',
  Aji: '味道',
  Peep: '刺',
  Direction: '方向',
  'Counter-hane': '反扳',
  Cuts: '斷點',
  'Both sides': '兩邊',
  'Counter-cut': '反挖',
  'Follow-up': '後續',
  Extend: '長',
  Crosscut: '扭斷',
  Shape: '形',
  Cut: '斷',
  'Gap safety': '空隙安全',
  Cap: '鎮',
  Invasion: '入侵',
  Attachment: '靠',
  Split: '分斷',
  'Shoulder hit': '肩衝',
  Support: '支援',
  'Forcing points': '逼著點',
  Seki: '雙活',
  Endgame: '收官',
  Targets: '目標',
  Extension: '拆',
  Pincer: '夾',
  Base: '根據',
  Influence: '勢力',
  Target: '目標',
  'Corner secure': '固角',
  'Invasion aji': '入侵味道',
  'Outside influence': '外勢',
  'Approach side': '掛角方向',
  Ladders: '征子',
  Shimari: '守角',
  Approach: '掛角',
  'Joseki aim': '定石意圖',
  'Outside strength': '外側厚味',
};

function localizeChecks(checks: string[], lang: UiLanguage): string[] {
  if (lang !== 'zh-TW') return checks;
  return checks.map((check) => CHECK_ZH[check] ?? check);
}

function localizeLabel(label: string, lang: UiLanguage): string {
  if (lang !== 'zh-TW') return label;
  if (LABEL_ZH[label]) return LABEL_ZH[label]!;
  // e.g. "3rd-line side move"
  const lineSide = label.match(/^(\d+)(?:st|nd|rd|th)-line side move$/);
  if (lineSide) return `${lineSide[1]} 路線邊著手`;
  if (label.includes('3-3')) return label.replace('3-3', '三三');
  if (label.includes('4-4')) return label.replace('4-4', '星位');
  if (label.includes('3-4')) return label.replace('3-4', '小目');
  return label;
}

function localizeTone(tone: MoveInsightTone, lang: UiLanguage): string {
  if (lang !== 'zh-TW') return tone;
  return TONE_ZH[tone] ?? tone;
}

/** 將形狀教練顯示內容翻成目前 UI 語言（標籤／語氣／檢查項／解說）。 */
export function localizeMoveInsightDisplay(
  insight: MoveInsight,
  coach: MoveInsightCoach,
  lang: UiLanguage,
): { label: string; toneLabel: string; coach: MoveInsightCoach } {
  if (lang !== 'zh-TW') {
    return { label: insight.label, toneLabel: insight.tone, coach };
  }

  const label = localizeLabel(insight.label, lang);
  const toneLabel = localizeTone(insight.tone, lang);

  // 依類型給出繁中解說；未知類型則保留英文解說但翻譯檢查項。
  let beginner = coach.beginner;
  let pro = coach.pro;

  if (coach.beginner.includes('classic named shape')) {
    beginner = '這完成了經典有名形狀——好形能帶來連絡與眼位潛力。';
    pro = '確認這個形在此處真的有作用：效率比「像不像名形」更重要。';
  } else if (coach.beginner.includes('named whole-board opening')) {
    beginner = '這完成了有名的全局佈局——是整盤計畫，不只是一角。';
    pro = '研究此佈局的範譜，熟悉後續、入侵點與行棋方向。';
  } else if (insight.label === 'Stretch') {
    beginner = '從己方棋子穩健地長出；不搶速度，但不留弱點。';
    pro = '確認長之後是否更厚、是否錯過更急的戰場。';
  } else if (insight.tone === 'pass') {
    beginner = '雙方已無有價值著手時，虛手通常是正確的。';
    pro = '檢查劫材、單官、先手官子，以及虛手是否改變死活。';
  }

  return {
    label,
    toneLabel,
    coach: {
      beginner,
      pro,
      checks: localizeChecks(coach.checks, lang),
    },
  };
}
