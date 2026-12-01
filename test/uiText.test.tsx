import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getUiText, resolveUiLanguage } from '../src/utils/uiText';
import { MenuDrawer } from '../src/components/layout/MenuDrawer';
import { MobileTabBar } from '../src/components/layout/MobileTabBar';
import { BOARD_THEME_OPTIONS, getBoardTheme } from '../src/utils/boardThemes';

const drawerBaseProps = {
  open: true as const,
  onClose: () => undefined,
  onQuickNewGame: () => undefined,
  onNewGame: () => undefined,
  onSave: () => undefined,
  onSaveToLibrary: () => undefined,
  onLoad: () => undefined,
  onScanBoard: () => undefined,
  onCopy: () => undefined,
  onCopyText: () => undefined,
  onCopyShareLink: () => undefined,
  onCopyBoardImage: () => undefined,
  onPaste: () => undefined,
  onSettings: () => undefined,
  onCommandPalette: () => undefined,
  onKeyboardHelp: () => undefined,
  onAbout: () => undefined,
};

describe('uiText 雙語切換與預設繁體中文', () => {
  it('預設解析為繁體中文，明確指定 en 時切換為英語', () => {
    expect(resolveUiLanguage(undefined)).toBe('zh-TW');
    expect(resolveUiLanguage('zh-TW')).toBe('zh-TW');
    expect(resolveUiLanguage('en')).toBe('en');

    expect(getUiText('zh-TW').menu.title).toBe('選單');
    expect(getUiText('en').menu.title).toBe('Menu');
  });

  it('MenuDrawer 預設顯示繁體中文並可切換為英語與選擇 KaTrain 棋盤風格', () => {
    const zhHtml = renderToStaticMarkup(
      <MenuDrawer
        {...drawerBaseProps}
        settings={{
          showCoordinates: true,
          showMoveNumbers: false,
          soundEnabled: true,
          katagoVisits: 300,
          boardTheme: 'bamboo',
        }}
        onUpdateSettings={() => undefined}
      />,
    );
    expect(zhHtml).toContain('>選單<');
    expect(zhHtml).toContain('新建對局');
    expect(zhHtml).toContain('棋盤與棋子風格');
    expect(zhHtml).toContain('KaTrain (經典竹紋)');

    const enHtml = renderToStaticMarkup(<MenuDrawer {...drawerBaseProps} appLocale="en" />);
    expect(enHtml).toContain('>Menu<');
    expect(enHtml).toContain('New Game');
  });

  it('MobileTabBar 支援繁體中文與英語切換', () => {
    const zhHtml = renderToStaticMarkup(<MobileTabBar activeTab="board" onTabChange={() => undefined} appLocale="zh-TW" />);
    expect(zhHtml).toContain('>棋盤<');
    expect(zhHtml).toContain('>變化樹<');

    const enHtml = renderToStaticMarkup(<MobileTabBar activeTab="board" onTabChange={() => undefined} appLocale="en" />);
    expect(enHtml).toContain('>Board<');
    expect(enHtml).toContain('>Tree<');
  });

  it('KaTrain 經典風格（bamboo）使用 KaTrain 棋盤與棋子資源且列於可選清單', () => {
    const theme = getBoardTheme('bamboo');
    expect(theme.board.texture).toContain('katrain/board.png');
    expect(theme.stones.black.image).toContain('katrain/B_stone.png');
    expect(theme.stones.white.image).toContain('katrain/W_stone.png');
    expect(BOARD_THEME_OPTIONS.some((item) => item.value === 'bamboo')).toBe(true);
  });
});
