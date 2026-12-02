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
  Hane: '扳',
};

/** 依著手標籤／語氣對應的繁中形狀教練解說（與 getMoveInsightCoach 分支對齊）。 */
const COACH_ZH_BY_LABEL: Record<string, Pick<MoveInsightCoach, 'beginner' | 'pro'>> = {
  '3-3 Point Invasion': {
    beginner: '三三入侵能立刻佔角，但會送給對方一道厚實的外勢壁。',
    pro: '是否打入，要看這道壁與全局其餘部分的配合是否划算。',
  },
  Stretch: {
    beginner: '從己方棋子穩健地長出；不搶速度，但不留弱點。',
    pro: '確認長之後是否更厚、是否錯過更急的戰場。',
  },
  Capture: {
    beginner: '提子能拿掉對方棋子，也常能立刻安定局部戰鬥。',
    pro: '檢查提子是否先手、是否造成欠氣，或留下接不歸／劫。',
  },
  Atari: {
    beginner: '打吃讓對方只剩一氣，對方通常需要應一手。',
    pro: '確認打吃是否有利；鬆散的打吃可能幫對方變厚或丟掉先手。',
  },
  'Self-atari': {
    beginner: '自殺打吃代表自己的棋只剩一氣，下一手可能被提。',
    pro: '先讀清楚它是否能當成逼著棄子、征子、接不歸或劫材。',
  },
  Suicide: {
    beginner: '多數規則不許自殺手，因為落下的棋沒有氣。',
    pro: '若來自匯入棋譜，請檢查規則設定，以及這手是否本應被判非法。',
  },
  'Empty triangle': {
    beginner: '空三角能連絡，但常常又慢又重。',
    pro: '看看雙、虎口、尖或先手交換，能否更有效率地保住連絡。',
  },
  'Bamboo joint': {
    beginner: '雙是輕巧的連絡：一邊被攻，另一邊通常還能接回。',
    pro: '檢查雙是否欠氣、是否怕逼著，或改成先手交換更好。',
  },
  "Tiger's mouth": {
    beginner: '虎口能守住斷點，同時保持棋形彈性。',
    pro: '檢查刺、氣數，以及虎口是否朝向戰鬥的重要方向。',
  },
  Cut: {
    beginner: '挖斷想把對方拆開，逼對方分開求活或接回。',
    pro: '讀征子、網、反挖，以及切斷的棋是否氣夠。',
  },
  Hane: {
    beginner: '扳沿著接觸彎過去，常同時施壓並成形。',
    pro: '讀反扳、斷點、征子，以及扳後氣數是否夠用。',
  },
  Wedge: {
    beginner: '挖擠進對方兩子之間，常以分斷為目標。',
    pro: '檢查兩邊是否都能處理，還是挖進去的棋會變成弱子。',
  },
  'Shoulder hit': {
    beginner: '肩衝靠在對方棋上，壓縮其實地並築起外勢。',
    pro: '檢查方向、後續斷點，以及對方推通是否反而有利。',
  },
  Attachment: {
    beginner: '靠會碰到對方棋，雙方通常都要仔細讀局部接觸戰。',
    pro: '檢查扳、長、扭斷，以及靠是否先手幫對方變厚。',
  },
  'Diagonal (kosumi)': {
    beginner: '尖能輕巧連絡，同時留出應對壓力的空間。',
    pro: '檢查尖是否夠堅實，或實接、虎口、跳是否更有效率。',
  },
  'One-point jump': {
    beginner: '一間跳能從己方棋快速伸出，同時維持鬆連絡。',
    pro: '檢查刺、斷，以及跳是否給對方太輕鬆的逼著。',
  },
  'Two-point jump': {
    beginner: '二間跳比一間跳更快，但空隙更大，對方較易打入。',
    pro: '檢查附近厚味能否護住空隙，或鎮、肩衝、打入是否能懲罰距離。',
  },
  'Small knight': {
    beginner: '小飛是快速又靈活的連絡，但常見一個斷點弱點。',
    pro: '讀靠與斷點，尤其任一方氣緊時更要小心。',
  },
  'Large knight': {
    beginner: '大飛更寬更快，因此更需要附近棋的支援。',
    pro: '檢查對方能否分斷、肩衝，或在形狀安定前從外側靠壓。',
  },
  'Diagonal jump': {
    beginner: '大斜在距離上連結，往往偏重速度而非堅實連絡。',
    pro: '檢查斜點附近的逼著點，以及更近的一手是否能消掉重要味道。',
  },
  Connect: {
    beginner: '接起來較難被斷，也較容易做活。',
    pro: '比較實接與逼著、虎口、反挖哪一種更划算。',
  },
  Fill: {
    beginner: '補自己被圍住的點有時正確，但常常是在己方形狀裡多花一手。',
    pro: '先確認這點是否關係死活、劫、雙活、單官或終盤點目。',
  },
  'Low approach': {
    beginner: '低掛一邊求角地或根據，一邊壓縮對方。',
    pro: '依夾擊、拆、征子與附近厚味選擇掛角方向。',
  },
  'High approach': {
    beginner: '高掛更看重外勢與壓力，而不是立刻佔地。',
    pro: '檢查高掛是攻擊弱棋、構築模樣，還是讓對方輕鬆得到根據。',
  },
  'Low enclosure': {
    beginner: '低守角能鞏固角地，讓對方較難打入。',
    pro: '比較守角是否比掛另一角、拆邊或保留先手更大。',
  },
  'High enclosure': {
    beginner: '高守角角地較寬，也更指向外勢。',
    pro: '檢查掛角時機、外側方向，以及較寬的形是否留下入侵味道。',
  },
};

const GENERIC_SHAPE_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '這完成了經典有名形狀——好形能帶來連絡與眼位潛力。',
  pro: '確認這個形在此處真的有作用：效率比「像不像名形」更重要。',
};

const GENERIC_FUSEKI_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '這完成了有名的全局佈局——是整盤計畫，不只是一角。',
  pro: '研究此佈局的範譜，熟悉後續、入侵點與行棋方向。',
};

const PASS_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '雙方已無有價值著手時，虛手通常是正確的。',
  pro: '檢查劫材、單官、先手官子，以及虛手是否改變死活。',
};

const CENTER_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '中央著手在築勢力，但需要附近棋或弱棋才有意義。',
  pro: '尋找攻擊目標、扇形線，以及外勢能否轉成實利。',
};

const SIDE_LOW_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '低位邊著手重在邊地與安定。',
  pro: '檢查拆的距離、附近厚味、斷點，以及這手是否先手。',
};

const SIDE_HIGH_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '高位邊著手重在勢力、施壓與構築模樣。',
  pro: '檢查拆的距離、附近厚味、斷點，以及這手是否先手。',
};

const POINT_33_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '三三能快速確保角地，常會把外勢讓給對方。',
  pro: '打入前先數外勢，確認對方無法兩邊得利。',
};

const POINT_44_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '星位展開快，後續選擇也多。',
  pro: '依征子、夾擊與哪一邊更重要來選擇掛角方向。',
};

const POINT_34_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '小目偏重實地，守角或拆邊方向也較清楚。',
  pro: '讀掛角壓力、守角價值，以及外側方向是否契合全局。',
};

const CORNER_DEFAULT_COACH_ZH: Pick<MoveInsightCoach, 'beginner' | 'pro'> = {
  beginner: '角上的著手是在交換實地、勢力與速度。先問這個角想要什麼。',
  pro: '檢查局部定石方向、外側厚味、征子，以及交換後誰拿先手。',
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

function localizeCoachText(insight: MoveInsight, coach: MoveInsightCoach): Pick<MoveInsightCoach, 'beginner' | 'pro'> {
  const byLabel = COACH_ZH_BY_LABEL[insight.label];
  if (byLabel) return byLabel;

  if (coach.beginner.includes('classic named shape')) return GENERIC_SHAPE_COACH_ZH;
  if (coach.beginner.includes('named whole-board opening')) return GENERIC_FUSEKI_COACH_ZH;
  if (insight.tone === 'pass') return PASS_COACH_ZH;
  if (insight.tone === 'center') return CENTER_COACH_ZH;
  if (insight.tone === 'side') {
    const lowSide = insight.label.includes('2nd-line') || insight.label.includes('3rd-line');
    return lowSide ? SIDE_LOW_COACH_ZH : SIDE_HIGH_COACH_ZH;
  }
  if (insight.label.includes('3-3')) return POINT_33_COACH_ZH;
  if (insight.label.includes('4-4')) return POINT_44_COACH_ZH;
  if (insight.label.includes('3-4')) return POINT_34_COACH_ZH;
  return CORNER_DEFAULT_COACH_ZH;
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

  const localizedText = localizeCoachText(insight, coach);

  return {
    label: localizeLabel(insight.label, lang),
    toneLabel: localizeTone(insight.tone, lang),
    coach: {
      beginner: localizedText.beginner,
      pro: localizedText.pro,
      checks: localizeChecks(coach.checks, lang),
    },
  };
}
