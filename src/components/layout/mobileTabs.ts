/**
 * 手機底部分頁的共用詞彙：有哪些分頁、各分頁對應哪個面板。
 *
 * 與 kayago.app 對齊：棋盤｜信息｜變化樹｜分析｜棋庫
 */

export type MobileTab = 'board' | 'info' | 'tree' | 'analysis' | 'library';

/**
 * 變化樹／信息／分析共用同一側欄容器；目前作用中的分頁決定 aria 標籤。
 */
export const MOBILE_TAB_PANEL_IDS: Record<MobileTab, string> = {
  board: 'mobile-panel-board',
  info: 'mobile-panel-side',
  tree: 'mobile-panel-side',
  analysis: 'mobile-panel-side',
  library: 'mobile-panel-library',
};

export const mobileTabId = (tab: MobileTab): string => `mobile-tab-${tab}`;

export const LAZILY_MOUNTED_TABS: ReadonlySet<MobileTab> = new Set<MobileTab>(['library']);

/** 側欄分頁（會開啟 RightPanel）。 */
export const RIGHT_PANEL_MOBILE_TABS: ReadonlySet<MobileTab> = new Set<MobileTab>([
  'info',
  'tree',
  'analysis',
]);

/** The panel a tab may claim to control, given whether it is the active one. */
export function tabPanelId(tab: MobileTab, isActive: boolean): string | undefined {
  if (!isActive && LAZILY_MOUNTED_TABS.has(tab)) return undefined;
  return MOBILE_TAB_PANEL_IDS[tab];
}
