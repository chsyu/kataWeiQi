import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TopControlBar } from '../src/components/layout/TopControlBar';
import { useGameStore } from '../src/store/gameStore';
import { describeInsertProgress } from '../src/utils/insertMode';
import type { BoardThemeId } from '../src/types';

const noop = () => undefined;
const activeTheme: BoardThemeId = 'hikaru';

const baseProps = {
  settings: { ...useGameStore.getState().settings, soundEnabled: false, boardTheme: activeTheme },
  updateControls: noop,
  updateSettings: noop,
  regionOfInterest: null,
  setRegionOfInterest: noop,
  isInsertMode: false,
  insertProgress: describeInsertProgress(0),
  isEditMode: false,
  isAnalysisMode: false,
  toggleAnalysisMode: noop,
  engineDot: 'bg-[var(--ui-success)]',
  viewMenuOpen: false,
  setViewMenuOpen: noop,
  analyzeExtra: noop,
  startSelectRegionOfInterest: noop,
  cancelSelectRegionOfInterest: noop,
  isSelectingRegionOfInterest: false,
  resetCurrentAnalysis: noop,
  clearAnalysisCache: noop,
  toggleInsertMode: noop,
  selfplayToEnd: noop,
  toggleContinuousAnalysis: noop,
  makeAiMove: noop,
  rotateBoard: noop,
  toggleTeachMode: noop,
  isTeachMode: false,
  isGameAnalysisRunning: false,
  gameAnalysisType: null,
  startQuickGameAnalysis: noop,
  startFastGameAnalysis: noop,
  stopGameAnalysis: noop,
  setIsGameAnalysisOpen: noop,
  setIsGameReportOpen: noop,
  onOpenTsumegoFrame: noop,
  onOpenMenu: noop,
  onQuickNewGame: noop,
  onNewGame: noop,
  onSaveSgf: noop,
  onSaveToLibrary: noop,
  onLoadSgf: noop,
  onOpenSidePanel: noop,
  onCopySgf: noop,
  onPasteSgf: noop,
  onScanBoard: noop,
  onSettings: noop,
  onCommandPalette: noop,
  onKeyboardHelp: noop,
  onAbout: noop,
};

describe('TopControlBar', () => {
  it('手機版頂部列為左側漢堡、右側 AI 引擎捷徑與完整設定齒輪', () => {
    const withoutEngine = renderToStaticMarkup(<TopControlBar {...baseProps} isMobile={true} />);
    expect(withoutEngine).toContain('data-mobile-settings-button="true"');
    expect(withoutEngine).not.toContain('data-mobile-ai-engine-button="true"');

    const html = renderToStaticMarkup(
      <TopControlBar {...baseProps} isMobile={true} onAiEngineSettings={noop} />,
    );

    expect(html).toContain('data-mobile-settings-button="true"');
    expect(html).toContain('data-mobile-ai-engine-button="true"');
    expect(html).not.toContain('data-mobile-sound-toggle="true"');
    expect(html).not.toContain('data-mobile-board-theme-cycle="true"');
    expect(html).not.toContain('data-mobile-tools-dialog="true"');
  });

  it('does not duplicate mobile quick toggles in the desktop header', () => {
    const html = renderToStaticMarkup(
      <TopControlBar {...baseProps} isMobile={false} onAiEngineSettings={noop} />,
    );

    expect(html).not.toContain('data-mobile-settings-button="true"');
    expect(html).not.toContain('data-mobile-ai-engine-button="true"');
    expect(html).not.toContain('data-mobile-sound-toggle="true"');
    expect(html).not.toContain('data-mobile-board-theme-cycle="true"');
  });

  it('lists all locale choices when the desktop language switcher is open', () => {
    const source = readFileSync('src/components/layout/LanguageSwitcher.tsx', 'utf8');

    expect(source).toContain('data-language-switcher-menu="true"');
    expect(source).toContain('data-language-option={locale.value}');
    expect(source).toContain('role="listbox"');
    expect(source).toContain('role="option"');
    expect(source).toContain('onLocaleChange(locale);');
    expect(source).toContain('Select document language metadata');
    expect(readFileSync('src/index.css', 'utf8')).toContain('.app-language-switcher');
  });

  it('returns focus to the language trigger after keyboard dismissal or selection', () => {
    const source = readFileSync('src/components/layout/LanguageSwitcher.tsx', 'utf8');

    expect(source).toContain('const triggerRef = React.useRef<HTMLButtonElement>(null)');
    expect(source).toContain('triggerRef.current?.focus({ preventScroll: true })');
    expect(source).toContain("event.key === 'Escape' && !event.defaultPrevented");
    expect(source).toContain('closeWithFocus();');
    expect(source).toContain('ref={triggerRef}');
  });

  it('explains that quick new game uses defaults and checks unsaved changes', () => {
    const html = renderToStaticMarkup(<TopControlBar {...baseProps} isMobile={false} />);

    expect(html).toContain('Quick new game (19×19): uses your saved defaults and replaces the current game after the unsaved-changes check.');
  });

  it('labels theme selectors in the view menu', () => {
    const html = renderToStaticMarkup(<TopControlBar {...baseProps} viewMenuOpen={true} isMobile={false} />);

    expect(html).toContain('data-top-view-menu="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="false"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toMatch(/aria-controls="[^"]+"/);
    expect(html).toMatch(/aria-labelledby="[^"]+"/);
    for (const id of ['top-control-ui-theme', 'top-control-board-theme']) {
      expect(html).toContain(`for="${id}"`);
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('>Heatmap</span>');
  });

  it('exposes boolean menu actions as pressed buttons', () => {
    const html = renderToStaticMarkup(<TopControlBar {...baseProps} viewMenuOpen={true} isMobile={false} />);
    const buttons = html.split('<button').slice(1).map((chunk) => `<button${chunk.split('</button>')[0]}`);
    const toggleLabels = [
      'Fullscreen',
      'Coordinates',
      'Next move preview',
      'Move numbers',
      'Board controls',
      'Analysis bar',
      'Sound',
      'Children',
      'Dots',
      'Top moves',
      'Heatmap',
      'Territory',
      'Swing',
    ];

    for (const label of toggleLabels) {
      const button = buttons.find((markup) => (
        markup.includes('class="view-toggle')
        && new RegExp(`aria-label="${label}(,|")`).test(markup)
      ));
      expect(button, label).toBeDefined();
      expect(button, label).toMatch(/aria-pressed="(true|false)"/);
    }
    expect(buttons.filter((markup) => markup.includes('view-toggle-mark'))).toHaveLength(toggleLabels.length);
  });

  it('手機版頂部列右側設定按鈕依語系切換標題且不再渲染重複的 Tools 視窗', () => {
    const zhHtml = renderToStaticMarkup(
      <TopControlBar
        {...baseProps}
        settings={{ ...baseProps.settings, appLocale: 'zh-TW' }}
        viewMenuOpen={true}
        isMobile={true}
      />,
    );
    const enHtml = renderToStaticMarkup(
      <TopControlBar
        {...baseProps}
        settings={{ ...baseProps.settings, appLocale: 'en' }}
        viewMenuOpen={true}
        isMobile={true}
      />,
    );

    expect(zhHtml).toContain('aria-label="完整設定"');
    expect(enHtml).toContain('aria-label="Settings"');
    expect(zhHtml).not.toContain('data-mobile-tools-dialog="true"');
  });

  it('has one toolbar menu, so there is nothing to keep it exclusive with', () => {
    const source = readFileSync('src/components/layout/TopControlBar.tsx', 'utf8');

    // This used to assert the view menu closed the analysis popover. That
    // popover was guarded by !isMobile inside a mobile-only component and never
    // rendered, so the coordination it needed was imaginary. What remains is
    // that the view trigger toggles its own menu and nothing else.
    expect(source).toContain('setViewMenuOpen(!viewMenuOpen);');
    expect(source).toContain('title="View options"');
    expect(source).not.toContain('setAnalysisMenuOpen');
  });

  it('uses explicit button types in toolbar popovers and menus', () => {
    const source = readFileSync('src/components/layout/TopControlBar.tsx', 'utf8');

    expect(source.match(/<button\b(?![^>]*\btype=)[^>]*>/gs) ?? []).toEqual([]);
  });

  it('leaves the engine reading to the command bar when that bar is up', () => {
    const source = readFileSync('src/components/layout/TopControlBar.tsx', 'utf8');
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');

    // `xl:` is a width, and this bar's shell is chosen by width *and* height.
    // At 1280x460 the badge appeared beside the analysis command bar's own
    // status, which docks in that layout's right margin — the same
    // "Loading · WebGPU" twice, 980px apart. Measured there: the badge is gone
    // in analyze mode, kept in play mode, and back as soon as an edit tool
    // hides the command bar, which is the one case where it is the only
    // reading on screen.
    expect(source).toContain('analysisCommandBarVisible?: boolean;');
    expect(source).toContain('{!analysisCommandBarVisible && (');
    expect(layout).toContain('analysisCommandBarVisible={showBoardAnalysisCommandBar}');
  });
});
