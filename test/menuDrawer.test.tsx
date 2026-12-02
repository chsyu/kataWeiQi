import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MenuDrawer } from '../src/components/layout/MenuDrawer';
import type { LibraryFile } from '../src/utils/library';

const recentFile: LibraryFile = {
  id: 'recent-1',
  type: 'file',
  name: 'Teaching Game',
  parentId: null,
  createdAt: Date.UTC(2026, 0, 1),
  updatedAt: Date.UTC(2026, 0, 2, 12, 30),
  sgf: '(;GM[1]SZ[19])',
  moveCount: 42,
  size: 1536,
  metadata: {},
};

/**
 * Every required handler in one place. Adding a prop to MenuDrawer used to
 * break each of the eight literals below in turn; now it breaks this.
 */
const baseProps = {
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

describe('MenuDrawer', () => {
  it('shows move count and size for recent games', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
        recentItems={[recentFile]}
        onOpenRecent={() => undefined}
      />,
    );

    expect(html).toContain('Teaching Game');
    expect(html).toContain('42 moves · 1.5 KB');
  });

  it('keeps the mobile recent list to the same three-game budget as Home', () => {
    const recentItems = Array.from({ length: 4 }, (_, index) => ({
      ...recentFile,
      id: `recent-${index + 1}`,
      name: `Recent Game ${index + 1}`,
      updatedAt: recentFile.updatedAt - index,
    }));
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
        recentItems={recentItems}
        onOpenRecent={() => undefined}
      />,
    );

    expect(html).toContain('Recent Game 1');
    expect(html).toContain('Recent Game 3');
    expect(html).not.toContain('Recent Game 4');
  });

  it('shows the save-copy shortcut beside the library save action', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
      />,
    );

    expect(html).toContain('另存至棋譜庫');
    expect(html).toContain('Ctrl+Shift+S');
  });

  it('explains that quick new game uses defaults and checks unsaved changes', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
        quickNewGameBoardSize={13}
      />,
    );

    expect(html).toContain('Quick new game (13×13): uses your saved defaults and replaces the current game after the unsaved-changes check.');
    expect(html).toContain('預設');
  });

  it('offers Traditional Chinese / English language toggles in settings', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
        appLocale="zh-TW"
        onLocaleChange={() => undefined}
      />,
    );

    expect(html).toContain('介面語言');
    expect(html).toContain('繁體中文');
    expect(html).toContain('English');
  });

  it('keeps the drawer title, version badge, and close action available while scrolling', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
      />,
    );

    expect(html).toContain('data-menu-header="true"');
    expect(html).toContain('sticky top-0');
    expect(html).toContain('data-menu-version-badge="true"');
    expect(html).toContain('data-menu-version-footer="true"');
    expect(html).toMatch(/class="[^"]*ui-control[^"]*" aria-label="關閉選單"/);
  });

  it('keeps edit actions to copy and paste only', () => {
    const html = renderToStaticMarkup(<MenuDrawer {...baseProps} />);
    const editGrid = html.slice(html.indexOf('data-menu-action-grid="edit"'));
    const section = editGrid.slice(0, editGrid.indexOf('</div></div>'));

    expect(section).toContain('複製 SGF');
    expect(section).toContain('貼上 SGF');
    expect(section).not.toContain('複製分享連結');
    expect(section).not.toContain('複製棋盤圖片');
    expect(section).not.toContain('複製文字棋譜');
  });

  it('omits the study section so practice entry points stay on Home / command palette', () => {
    const html = renderToStaticMarkup(<MenuDrawer {...baseProps} />);
    expect(html).not.toContain('data-menu-action-grid="study"');
    expect(html).not.toContain('死活題練習');
    expect(html).not.toContain('互動課程');
  });

  it('groups common mobile actions into compact responsive grids', () => {
    const html = renderToStaticMarkup(
      <MenuDrawer
        {...baseProps}
        settings={{ soundEnabled: true, uiTheme: 'noir' }}
        onUpdateSettings={() => undefined}
      />,
    );

    expect(html).toContain('data-menu-drawer-panel="true"');
    expect(html).toContain('data-menu-action-grid="game"');
    expect(html).toContain('data-menu-action-grid="edit"');
    expect(html).toContain('data-menu-action-grid="settings"');
    expect(html).toContain('淺色模式');
    expect(html).toContain('靜音');
    expect(html).toContain('grid-cols-2');
  });

  it('keeps every drawer action on one line at phone width', () => {
    const css = readFileSync('src/index.css', 'utf8');

    // Seven of the nineteen two-per-row actions wrapped at 390px, and a
    // wrapped cell stretches its whole grid row, so the drawer came out ragged
    // and tall enough to push About below the fold.
    expect(css).toMatch(
      /\[data-menu-action-grid\] > button \{[^}]*padding-inline: 0\.5rem !important;[\s\S]*?font-size: 0\.8125rem;/
    );
    expect(css).toMatch(/\[data-menu-action-grid\] > button > span \{[^}]*gap: 0\.375rem !important;/);
  });

  it('balances incomplete action rows instead of rendering ghost cells', () => {
    const css = readFileSync('src/index.css', 'utf8');

    // Lines are gaps over a border-coloured backdrop, so no count of children
    // decides where a border goes, and a lone last action spans its row.
    expect(css).toMatch(/\[data-menu-action-grid\] \{\s*gap: 1px;\s*background: var\(--ui-border\) !important;/);
    expect(css).toMatch(/\[data-menu-action-grid\] > button:last-child:nth-child\(odd\) \{\s*grid-column: 1 \/ -1;/);
    expect(css).toContain("> button:last-child:nth-child(3n + 2) {\n      grid-column: span 2;");
    expect(css).not.toMatch(/\[data-menu-action-grid\] > button:nth-child\(odd\) \{\s*border-right/);
    expect(css).toMatch(/\[data-menu-action-grid='edit'\],[\s\S]{0,120}\[data-menu-action-grid='settings'\] \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important;/);
  });
});
