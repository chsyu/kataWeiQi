import type { AppLocaleId } from '../types';

export type UiLanguage = 'zh-TW' | 'en';

/**
 * 依目前設定的 `appLocale` 判斷顯示語言。
 * 除了明確選擇英語（`en`）外，其餘預設使用繁體中文（`zh-TW`）。
 */
export function resolveUiLanguage(appLocale?: AppLocaleId): UiLanguage {
  return appLocale === 'en' ? 'en' : 'zh-TW';
}

export interface UiTextDictionary {
  tabs: {
    board: string;
    info: string;
    tree: string;
    analysis: string;
    library: string;
    notesCount: (count: number) => string;
  };
  dock: {
    sectionLabel: string;
    blackWinRateAria: string;
    blackPrefix: string;
    scoreLeadPlaceholder: string;
    engineError: string;
    loadingModel: string;
    visitsCount: (visits: number) => string;
    thinking: string;
    idle: string;
    startAnalysis: string;
    stopAnalysis: string;
    aiMove: string;
    hints: string;
    territory: string;
    policy: string;
    settings: string;
    openSettingsDrawerAria: string;
  };
  menu: {
    title: string;
    closeMenu: string;
    mainMenuAria: string;
    sectionGame: string;
    home: string;
    quickNewGame: string;
    defaultsBadge: string;
    newGame: string;
    saveSgf: string;
    saveCopyToLibrary: string;
    openSgfModel: string;
    photoBoard: string;
    sectionEdit: string;
    copySgf: string;
    pasteSgfOgs: string;
    copyShareLink: string;
    copyBoardImage: string;
    copyPositionAsText: string;
    sectionStudy: string;
    lessons: string;
    scoreQuiz: string;
    drillMistakes: string;
    guessMove: string;
    problemPractice: string;
    rankLadder: string;
    proGameLibrary: string;
    sectionSettings: string;
    languageLabel: string;
    languageZhTw: string;
    languageEn: string;
    boardThemeLabel: string;
    coordsLabel: string;
    moveNumbersLabel: string;
    soundLabel: string;
    onLabel: string;
    offLabel: string;
    aiVisitsLabel: string;
    commandPalette: string;
    allSettings: string;
    keyboardShortcuts: string;
    about: string;
  };
  settingsModal: {
    title: string;
    closeSettings: string;
    searchPlaceholder: string;
    searchEmpty: (query: string) => string;
    done: string;
    tabs: {
      general: string;
      generalCompact: string;
      analysis: string;
      analysisCompact: string;
      ai: string;
      aiCompact: string;
      shortcuts: string;
      shortcutsCompact: string;
    };
    sections: {
      appearance: string;
      timer: string;
      analysisDetail: string;
      analysisOverlays: string;
    };
    labels: {
      showCoordinates: string;
      nextMovePreview: string;
      showMoveNumbers: string;
      showBoardControls: string;
      fuzzyStonePlacement: string;
      fuzzyStoneDesc: string;
      boardTheme: string;
      defaultBoardSize: string;
      defaultHandicap: string;
      newGameDefaultsDesc: string;
      appLocale: string;
      appLocaleDesc: string;
      uiTheme: string;
      uiDensity: string;
      soundEffects: string;
    };
  };
}

const ZH_TW: UiTextDictionary = {
  tabs: {
    board: '棋盤',
    info: '信息',
    tree: '變化樹',
    analysis: '分析',
    library: '棋譜庫',
    notesCount: (count) => `信息，${count} 則筆記`,
  },
  dock: {
    sectionLabel: '棋盤下方分析資料',
    blackWinRateAria: '黑方勝率',
    blackPrefix: '黑',
    scoreLeadPlaceholder: '目差 --',
    engineError: '引擎異常',
    loadingModel: '載入模型中…',
    visitsCount: (visits) => `${visits} 計算`,
    thinking: '思考中…',
    idle: '待命',
    startAnalysis: 'AI 分析',
    stopAnalysis: '停止分析',
    aiMove: 'AI 走一步',
    hints: '選點',
    territory: '領地',
    policy: '策略',
    settings: '設定',
    openSettingsDrawerAria: '開啟設定抽屜',
  },
  menu: {
    title: '選單',
    closeMenu: '關閉選單',
    mainMenuAria: '主選單',
    sectionGame: '對局與檔案',
    home: '首頁總覽',
    quickNewGame: '快速新局',
    defaultsBadge: '預設',
    newGame: '新建對局',
    saveSgf: '儲存 SGF',
    saveCopyToLibrary: '另存至棋譜庫',
    openSgfModel: '開啟 SGF / 模型',
    photoBoard: '拍照辨識棋盤',
    sectionEdit: '匯入與分享',
    copySgf: '複製 SGF',
    pasteSgfOgs: '貼上 SGF / OGS',
    copyShareLink: '複製分享連結',
    copyBoardImage: '複製棋盤圖片',
    copyPositionAsText: '複製文字棋譜',
    sectionStudy: '練習與棋譜',
    lessons: '互動課程',
    scoreQuiz: '點目測驗',
    drillMistakes: '惡手複習',
    guessMove: '猜下一手',
    problemPractice: '死活題練習',
    rankLadder: '段位天梯',
    proGameLibrary: '職業名局庫',
    sectionSettings: '快速設定與偏好',
    languageLabel: '介面語言',
    languageZhTw: '繁體中文',
    languageEn: 'English',
    boardThemeLabel: '棋盤與棋子風格',
    coordsLabel: '座標',
    moveNumbersLabel: '手數',
    soundLabel: '音效',
    onLabel: '開',
    offLabel: '關',
    aiVisitsLabel: 'AI 思考次數',
    commandPalette: '指令面板',
    allSettings: '完整設定',
    keyboardShortcuts: '快捷鍵說明',
    about: '關於本程式',
  },
  settingsModal: {
    title: '設定',
    closeSettings: '關閉設定',
    searchPlaceholder: '搜尋設定項目',
    searchEmpty: (query) => `找不到符合「${query}」的設定`,
    done: '完成',
    tabs: {
      general: '一般',
      generalCompact: '一般',
      analysis: '分析',
      analysisCompact: '分析',
      ai: 'AI 引擎',
      aiCompact: '引擎',
      shortcuts: '快捷鍵',
      shortcutsCompact: '按鍵',
    },
    sections: {
      appearance: '外觀與棋盤',
      timer: '計時與音效',
      analysisDetail: '分析詳細程度',
      analysisOverlays: '棋盤分析疊層',
    },
    labels: {
      showCoordinates: '顯示座標',
      nextMovePreview: '落子預覽',
      showMoveNumbers: '顯示手數',
      showBoardControls: '顯示棋盤控制列',
      fuzzyStonePlacement: '棋子自然微偏擺放',
      fuzzyStoneDesc: '讓落子略微偏離交叉點中心，模擬真實手擺手感。',
      boardTheme: '棋盤主題',
      defaultBoardSize: '預設棋盤大小',
      defaultHandicap: '預設讓子',
      newGameDefaultsDesc: '「新建對局」視窗的預設值。',
      appLocale: '介面語系',
      appLocaleDesc: '切換介面語言（繁體中文／English）與瀏覽器語系標記。',
      uiTheme: '介面主題',
      uiDensity: '介面密度',
      soundEffects: '落子與提子音效',
    },
  },
};

const EN: UiTextDictionary = {
  tabs: {
    board: 'Board',
    info: 'Info',
    tree: 'Tree',
    analysis: 'Analysis',
    library: 'Library',
    notesCount: (count) => `Info, ${count} ${count === 1 ? 'note' : 'notes'}`,
  },
  dock: {
    sectionLabel: 'Board analysis dock',
    blackWinRateAria: 'Black win rate',
    blackPrefix: 'Black',
    scoreLeadPlaceholder: 'Lead --',
    engineError: 'Engine error',
    loadingModel: 'Loading model…',
    visitsCount: (visits) => `${visits} visits`,
    thinking: 'Thinking…',
    idle: 'Idle',
    startAnalysis: 'Analyze',
    stopAnalysis: 'Stop',
    aiMove: 'AI Move',
    hints: 'Hints',
    territory: 'Territory',
    policy: 'Policy',
    settings: 'Settings',
    openSettingsDrawerAria: 'Open settings drawer',
  },
  menu: {
    title: 'Menu',
    closeMenu: 'Close menu',
    mainMenuAria: 'Main menu',
    sectionGame: 'Game',
    home: 'Home',
    quickNewGame: 'Quick New Game',
    defaultsBadge: 'Defaults',
    newGame: 'New Game',
    saveSgf: 'Save SGF',
    saveCopyToLibrary: 'Save Copy to Library',
    openSgfModel: 'Open SGF / Model',
    photoBoard: 'Photo Board',
    sectionEdit: 'Edit',
    copySgf: 'Copy SGF',
    pasteSgfOgs: 'Paste SGF / OGS',
    copyShareLink: 'Copy share link',
    copyBoardImage: 'Copy board image',
    copyPositionAsText: 'Copy position as text',
    sectionStudy: 'Study & Practice',
    lessons: 'Lessons',
    scoreQuiz: 'Score Quiz',
    drillMistakes: 'Drill Mistakes',
    guessMove: 'Guess the Move',
    problemPractice: 'Problem Practice',
    rankLadder: 'Rank Ladder',
    proGameLibrary: 'Pro Game Library',
    sectionSettings: 'Settings',
    languageLabel: 'Language',
    languageZhTw: '繁體中文',
    languageEn: 'English',
    boardThemeLabel: 'Board & Stone Style',
    coordsLabel: 'Coords',
    moveNumbersLabel: 'Numbers',
    soundLabel: 'Sound',
    onLabel: 'On',
    offLabel: 'Off',
    aiVisitsLabel: 'AI Visits',
    commandPalette: 'Command Palette',
    allSettings: 'Settings',
    keyboardShortcuts: 'Keyboard Shortcuts',
    about: 'About',
  },
  settingsModal: {
    title: 'Settings',
    closeSettings: 'Close settings',
    searchPlaceholder: 'Search settings',
    searchEmpty: (query) => `No setting matches “${query}”`,
    done: 'Done',
    tabs: {
      general: 'General',
      generalCompact: 'General',
      analysis: 'Analysis',
      analysisCompact: 'Analysis',
      ai: 'AI/Engine',
      aiCompact: 'Engine',
      shortcuts: 'Shortcuts',
      shortcutsCompact: 'Keys',
    },
    sections: {
      appearance: 'Appearance',
      timer: 'Timer',
      analysisDetail: 'Analysis Detail',
      analysisOverlays: 'Analysis Overlays',
    },
    labels: {
      showCoordinates: 'Show Coordinates',
      nextMovePreview: 'Next Move Preview',
      showMoveNumbers: 'Show Move Numbers',
      showBoardControls: 'Show Board Controls',
      fuzzyStonePlacement: 'Fuzzy Stone Placement',
      fuzzyStoneDesc: 'Sets stones slightly off-center, fixed once played.',
      boardTheme: 'Board Theme',
      defaultBoardSize: 'Default Board Size',
      defaultHandicap: 'Default Handicap',
      newGameDefaultsDesc: 'Defaults for the New Game dialog.',
      appLocale: 'Document language metadata',
      appLocaleDesc: 'Sets browser language metadata for accessibility and future translations.',
      uiTheme: 'UI Theme',
      uiDensity: 'UI Density',
      soundEffects: 'Sound Effects',
    },
  },
};

export function getUiText(appLocale?: AppLocaleId): UiTextDictionary {
  return resolveUiLanguage(appLocale) === 'en' ? EN : ZH_TW;
}
