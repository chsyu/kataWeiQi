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
  onPaste: () => undefined,
  onSettings: () => undefined,
  onAbout: () => undefined,
};

describe('uiText 雙語切換與預設繁體中文', () => {
  it('預設解析為繁體中文，明確指定 en 時切換為英語', () => {
    expect(resolveUiLanguage(undefined)).toBe('zh-TW');
    expect(resolveUiLanguage('zh-TW')).toBe('zh-TW');
    expect(resolveUiLanguage('en')).toBe('en');

    expect(getUiText('zh-TW').menu.title).toBe('kata圍棋');
    expect(getUiText('en').menu.title).toBe('kata圍棋');
    expect(getUiText('zh-TW').menu.sectionGame).toBe('對局');
    expect(getUiText('en').menu.sectionGame).toBe('Game');
  });

  it('MenuDrawer 預設顯示繁體中文並可切換為英語', () => {
    const zhHtml = renderToStaticMarkup(
      <MenuDrawer
        {...drawerBaseProps}
        settings={{
          soundEnabled: true,
          uiTheme: 'noir',
        }}
        onUpdateSettings={() => undefined}
      />,
    );
    expect(zhHtml).toContain('>kata圍棋<');
    expect(zhHtml).toContain('新建對局');
    expect(zhHtml).toContain('淺色模式');
    expect(zhHtml).toContain('靜音');
    expect(zhHtml).not.toContain('AI 引擎設定');

    const zhWithEngine = renderToStaticMarkup(
      <MenuDrawer
        {...drawerBaseProps}
        onAiEngineSettings={() => undefined}
        settings={{
          soundEnabled: true,
          uiTheme: 'noir',
        }}
        onUpdateSettings={() => undefined}
      />,
    );
    expect(zhWithEngine).toContain('data-menu-ai-engine="true"');
    expect(zhWithEngine).toContain('AI 引擎設定');

    const enHtml = renderToStaticMarkup(
      <MenuDrawer
        {...drawerBaseProps}
        appLocale="en"
        onAiEngineSettings={() => undefined}
        settings={{ soundEnabled: true, uiTheme: 'noir' }}
        onUpdateSettings={() => undefined}
      />,
    );
    expect(enHtml).toContain('>kata圍棋<');
    expect(enHtml).toContain('New Game');
    expect(enHtml).toContain('Light Mode');
    expect(enHtml).toContain('AI Engine Settings');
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
