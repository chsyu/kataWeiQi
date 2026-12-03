import React from 'react';
import {
  FaBars,
  FaChevronDown,
  FaCopy,
  FaFolderOpen,
  FaVolumeUp,
  FaVolumeMute,
  FaPaste,
  FaSlidersH,
  FaPlus,
  FaSearch,
  FaCog,
  FaSave,
  FaKeyboard,
  FaCamera,
  FaCheck,
  FaInfoCircle,
  FaBook,
  FaBolt,
  FaRobot,
} from 'react-icons/fa';
import type { GameSettings, RegionOfInterest } from '../../types';
import type { AnalysisControlsState } from './types';
import { EngineStatusBadge, IconButton } from './ui';
import { Timer } from '../Timer';
import { BOARD_THEME_OPTIONS } from '../../utils/boardThemes';
import { restoreFocusIfUnclaimed } from '../../utils/focusRestore';
import { UI_THEME_OPTIONS } from '../../utils/uiThemes';
import { useShortcutLabels } from '../../hooks/useShortcutLabels';
import { useBackGestureToClose } from '../../hooks/useEscapeToClose';
import { isFullscreenActive, subscribeFullscreenChange, toggleAppFullscreen } from '../../utils/fullscreen';
import { getQuickNewGameWarning } from '../../utils/quickNewGame';
import { resolveUiLanguage } from '../../utils/uiText';
import type { InsertProgress } from '../../utils/insertMode';

const TOP_CONTROL_SHORTCUT_IDS = [
  'settings-modal',
  'command-palette',
  'keyboard-help',
  'copy-sgf',
  'paste-sgf',
  'new-game',
  'save-sgf',
  'save-library',
  'open-sgf',
  'toggle-analysis',
  'toggle-children',
  'toggle-eval',
  'toggle-hints',
  'toggle-policy',
  'toggle-territory',
  'toggle-coordinates',
  'toggle-sound',
  'toggle-next-move-preview',
  'toggle-move-numbers',
  'fullscreen',
  'continuous-analysis',
  'analysis-extra',
  'analysis-equalize',
  'analysis-sweep',
  'analysis-alternative',
  'select-region',
  'reset-analysis',
  'ai-move',
  'escape',
  'rotate-board',
  'toggle-insert',
  'selfplay',
  'game-analysis-modal',
  'game-report-modal',
  'tsumego-frame-modal',
] as const;

type TopControlShortcutId = (typeof TOP_CONTROL_SHORTCUT_IDS)[number];

const stripShortcutSuffix = (title: string): string => title.replace(/\s*\([^)]+\)\s*$/, '');
const VIEW_MENU_UI_THEME_ID = 'top-control-ui-theme';
const VIEW_MENU_BOARD_THEME_ID = 'top-control-board-theme';

interface TopControlBarProps {
  settings: GameSettings;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  regionOfInterest: RegionOfInterest | null;
  setRegionOfInterest: (r: null) => void;
  isInsertMode: boolean;
  insertProgress: InsertProgress;
  isEditMode: boolean;
  isAnalysisMode: boolean;
  toggleAnalysisMode: () => void;
  engineDot: string;
  viewMenuOpen: boolean;
  setViewMenuOpen: (v: boolean) => void;
  // Analysis actions
  analyzeExtra: (action: 'extra' | 'equalize' | 'sweep' | 'alternative' | 'without-top' | 'stop') => void;
  startSelectRegionOfInterest: () => void;
  cancelSelectRegionOfInterest: () => void;
  isSelectingRegionOfInterest: boolean;
  resetCurrentAnalysis: () => void;
  clearAnalysisCache: () => void;
  canStopAnalysis?: boolean;
  canResetAnalysis?: boolean;
  canClearAnalysisCache?: boolean;
  toggleInsertMode: () => void;
  selfplayToEnd: () => void;
  toggleContinuousAnalysis: () => void;
  makeAiMove: () => void;
  rotateBoard: () => void;
  toggleTeachMode: () => void;
  isTeachMode: boolean;
  // Game analysis
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  startQuickGameAnalysis: () => void;
  startFastGameAnalysis: (opts?: { moveRange?: [number, number] | null }) => void;
  stopGameAnalysis: () => void;
  setIsGameAnalysisOpen: (v: boolean) => void;
  setIsGameReportOpen: (v: boolean) => void;
  onOpenTsumegoFrame: () => void;
  // Menu callbacks
  onOpenMenu: (inputMode: 'pointer' | 'keyboard') => void;
  onQuickNewGame: () => void;
  onNewGame: () => void;
  onSaveSgf: () => void;
  saveTitle?: string;
  onSaveToLibrary: () => void;
  onLoadSgf: () => void;
  onCopySgf: () => void;
  onPasteSgf: () => void;
  onScanBoard: () => void;
  onSettings: () => void;
  /** 開啟設定並直接定位 AI 引擎／模型。 */
  onAiEngineSettings?: () => void;
  onCommandPalette: () => void;
  onKeyboardHelp: () => void;
  onAbout: () => void;
  winRateLabel?: string | null;
  scoreLeadLabel?: string | null;
  pointsLostLabel?: string | null;
  engineMeta?: string | null;
  engineMetaTitle?: string;
  engineError?: string | null;
  isMobile?: boolean;
  /** True while the analysis command bar is showing its own engine status. */
  analysisCommandBarVisible?: boolean;
  /** 手機頂欄中央手數顯示（與下方導航同步）。 */
  moveCaption?: string | null;
}

export const TopControlBar: React.FC<TopControlBarProps> = ({
  settings,
  updateControls,
  updateSettings,
  regionOfInterest,
  setRegionOfInterest,
  isInsertMode,
  insertProgress,
  isEditMode,
  engineDot,
  viewMenuOpen,
  setViewMenuOpen,
  onOpenMenu,
  onQuickNewGame,
  onNewGame,
  onSaveSgf,
  saveTitle = 'Save SGF',
  onSaveToLibrary,
  onLoadSgf,
  onCopySgf,
  onPasteSgf,
  onScanBoard,
  onSettings,
  onAiEngineSettings,
  onCommandPalette,
  onKeyboardHelp,
  onAbout,
  winRateLabel,
  scoreLeadLabel,
  pointsLostLabel,
  engineMeta = null,
  engineMetaTitle,
  engineError,
  isMobile = false,
  analysisCommandBarVisible = false,
  moveCaption = null,
}) => {
  const topIconClass = 'ui-control';
  const shortcutLabels = useShortcutLabels(TOP_CONTROL_SHORTCUT_IDS);
  const withShortcut = (label: string, id: TopControlShortcutId) => `${label} (${shortcutLabels[id]})`;
  const saveControlTitle = withShortcut(stripShortcutSuffix(saveTitle), 'save-sgf');
  const quickNewGameTitle = getQuickNewGameWarning(settings.defaultBoardSize, settings.defaultHandicap);
  const viewMenuButtonRef = React.useRef<HTMLButtonElement>(null);
  const mobileToolsPanelRef = React.useRef<HTMLDivElement>(null);
  const mobileToolsCloseRef = React.useRef<HTMLButtonElement>(null);
  const mobileToolsInputModeRef = React.useRef<'pointer' | 'keyboard'>('keyboard');
  const [mobileToolsInputMode, setMobileToolsInputMode] = React.useState<'pointer' | 'keyboard'>('keyboard');
  const [mobileMenuInputMode, setMobileMenuInputMode] = React.useState<'pointer' | 'keyboard'>('keyboard');
  const viewPopoverId = React.useId();
  const viewPopoverTitleId = React.useId();
  const [isFullscreen, setIsFullscreen] = React.useState(() => {
    if (typeof document === 'undefined') return false;
    return isFullscreenActive();
  });

  React.useEffect(() => {
    if (mobileMenuInputMode !== 'pointer') return;
    const restoreKeyboardFocusStyles = () => setMobileMenuInputMode('keyboard');
    document.addEventListener('keydown', restoreKeyboardFocusStyles, { capture: true, once: true });
    return () => document.removeEventListener('keydown', restoreKeyboardFocusStyles, true);
  }, [mobileMenuInputMode]);

  const updateMobileToolsInputMode = React.useCallback((mode: 'pointer' | 'keyboard') => {
    mobileToolsInputModeRef.current = mode;
    setMobileToolsInputMode(mode);
  }, []);

  /** See BottomControlBar: the mobile tools sheet needs the back gesture for
   *  the same reason, and its capture-phase key handler cannot ask for it. */
  const closeViewMenuWithFocus = React.useCallback((
    restoreFocus = false,
    inputMode?: 'pointer' | 'keyboard',
  ) => {
    if (inputMode) updateMobileToolsInputMode(inputMode);
    setViewMenuOpen(false);
    if (restoreFocus && typeof window !== 'undefined') {
      window.setTimeout(() => restoreFocusIfUnclaimed(viewMenuButtonRef.current), 0);
    }
  }, [setViewMenuOpen, updateMobileToolsInputMode]);

  useBackGestureToClose(
    React.useCallback(() => closeViewMenuWithFocus(true, 'pointer'), [closeViewMenuWithFocus]),
    isMobile && viewMenuOpen,
  );

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const handle = () => setIsFullscreen(isFullscreenActive());
    return subscribeFullscreenChange(handle);
  }, []);

  React.useEffect(() => {
    if (!viewMenuOpen) return;
    const focusableSelector = [
      'a[href]:not([tabindex="-1"])',
      'button:not([disabled]):not([tabindex="-1"])',
      'input:not([disabled]):not([tabindex="-1"])',
      'select:not([disabled]):not([tabindex="-1"])',
      'textarea:not([disabled]):not([tabindex="-1"])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');
    let focusCloseButton = 0;
    if (isMobile && viewMenuOpen) {
      focusCloseButton = window.requestAnimationFrame(() => {
        mobileToolsCloseRef.current?.focus({ preventScroll: true });
      });
    }
    const handlePointerDown = () => {
      if (isMobile && viewMenuOpen) updateMobileToolsInputMode('pointer');
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isMobile && viewMenuOpen) updateMobileToolsInputMode('keyboard');
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (viewMenuOpen) closeViewMenuWithFocus(true, 'keyboard');
        return;
      }
      if (event.key !== 'Tab' || event.defaultPrevented || !isMobile || !viewMenuOpen) return;

      const panel = mobileToolsPanelRef.current;
      if (!panel) return;
      const focusableElements = Array.from(panel.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => element.getClientRects().length > 0);
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }

      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !panel.contains(activeElement))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (activeElement === last || !panel.contains(activeElement))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      if (focusCloseButton) window.cancelAnimationFrame(focusCloseButton);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [
    closeViewMenuWithFocus,
    isMobile,
    updateMobileToolsInputMode,
    viewMenuOpen,
  ]);

  React.useEffect(() => {
    if (!isMobile || viewMenuOpen || mobileToolsInputModeRef.current !== 'pointer') return;
    const trigger = viewMenuButtonRef.current;
    if (!trigger) return;
    const clearPointerFocus = () => updateMobileToolsInputMode('keyboard');
    trigger.addEventListener('blur', clearPointerFocus);
    document.addEventListener('keydown', clearPointerFocus, true);
    document.addEventListener('pointerdown', clearPointerFocus, true);
    return () => {
      trigger.removeEventListener('blur', clearPointerFocus);
      document.removeEventListener('keydown', clearPointerFocus, true);
      document.removeEventListener('pointerdown', clearPointerFocus, true);
    };
  }, [isMobile, mobileToolsInputMode, updateMobileToolsInputMode, viewMenuOpen]);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    void toggleAppFullscreen().catch(() => {});
  };
  const closeViewMenu = () => setViewMenuOpen(false);
  const closeViewMenuIfMobile = () => {
    if (isMobile) closeViewMenuWithFocus(true, mobileToolsInputModeRef.current);
  };

  /**
   * A menu toggle reads its state from a leading check, the way every other
   * view menu does. The old rows spelled it out in faint grey ("on · K"),
   * which is the same colour whether it is on or off — you had to read the
   * word to know. `aria-pressed` already announces the state, so the label
   * says what the row is, once.
   */
  const viewToggleRow = ({ label, on, shortcut, onToggle, icon, disabled, extraClass }: {
    label: string;
    on: boolean;
    shortcut?: string;
    onToggle: () => void;
    icon?: React.ReactNode;
    disabled?: boolean;
    extraClass?: string;
  }) => (
    <button
      type="button"
      className={[
        'view-toggle w-full px-3 py-2 text-left flex items-center justify-between',
        disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-[var(--ui-surface-2)]',
        extraClass ?? '',
      ].filter(Boolean).join(' ')}
      disabled={disabled}
      aria-pressed={on}
      aria-label={shortcut ? `${label}, shortcut ${shortcut}` : label}
      onClick={() => { onToggle(); closeViewMenuIfMobile(); }}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="view-toggle-mark" aria-hidden="true">{on ? <FaCheck size={11} /> : null}</span>
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {shortcut ? <span className="view-toggle-key text-xs ui-text-faint">{shortcut}</span> : null}
    </button>
  );
  const isZh = resolveUiLanguage(settings.appLocale) === 'zh-TW';
  const desktopViewMenu = (
    <div className="grid grid-cols-2" data-mobile-tools-view-grid="true">
      {/* Settings column */}
      <div className="flex flex-col border-r border-[var(--ui-border)]">
        {viewToggleRow({
          label: isZh ? '全螢幕' : 'Fullscreen',
          on: isFullscreen,
          shortcut: shortcutLabels.fullscreen,
          onToggle: toggleFullscreen,
        })}
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onCommandPalette(); }}
        >
          <span className="flex items-center gap-2"><FaSearch /> {isZh ? '指令面板' : 'Command palette'}</span><span className="text-xs ui-text-faint">{shortcutLabels['command-palette']}</span>
        </button>
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onSettings(); }}
        >
          <span className="flex items-center gap-2"><FaCog /> {isZh ? '設定' : 'Settings'}</span><span className="text-xs ui-text-faint">{shortcutLabels['settings-modal']}</span>
        </button>
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onKeyboardHelp(); }}
        >
          <span className="flex items-center gap-2"><FaKeyboard /> {isZh ? '快捷鍵說明' : 'Keyboard shortcuts'}</span><span className="text-xs ui-text-faint">{shortcutLabels['keyboard-help']}</span>
        </button>
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onAbout(); }}
        >
          <span className="flex items-center gap-2"><FaInfoCircle /> {isZh ? '關於' : 'About'}</span><span className="text-xs ui-text-faint">{isZh ? '版本' : 'Build'}</span>
        </button>
        <div className="mobile-tools-redundant h-px bg-[var(--ui-border)] w-full" />
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { onCopySgf(); closeViewMenuIfMobile(); }}
        >
          <span className="flex items-center gap-2"><FaCopy /> {isZh ? '複製 SGF' : 'Copy SGF'}</span><span className="text-xs ui-text-faint">{shortcutLabels['copy-sgf']}</span>
        </button>
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { closeViewMenu(); onPasteSgf(); }}
        >
          <span className="flex items-center gap-2"><FaPaste /> {isZh ? '貼上 SGF／OGS' : 'Paste SGF/OGS'}</span><span className="text-xs ui-text-faint">{shortcutLabels['paste-sgf']}</span>
        </button>
        <button type="button"
          className="mobile-tools-redundant w-full px-3 py-2 text-left hover:bg-[var(--ui-surface-2)] flex items-center justify-between"
          onClick={() => { onScanBoard(); closeViewMenu(); }}
        >
          <span className="flex items-center gap-2"><FaCamera /> {isZh ? '拍照辨識棋盤' : 'Photo Board'}</span>
        </button>
        <div className="mobile-tools-redundant h-px bg-[var(--ui-border)] w-full" />
        {viewToggleRow({
          label: isZh ? '棋盤座標' : 'Coordinates',
          on: settings.showCoordinates,
          shortcut: shortcutLabels['toggle-coordinates'],
          onToggle: () => updateSettings({ showCoordinates: !settings.showCoordinates }),
        })}
        {viewToggleRow({
          label: isZh ? '下一手預覽' : 'Next move preview',
          on: settings.showNextMovePreview,
          shortcut: shortcutLabels['toggle-next-move-preview'],
          onToggle: () => updateSettings({ showNextMovePreview: !settings.showNextMovePreview }),
        })}
        {viewToggleRow({
          label: isZh ? '顯示手數' : 'Move numbers',
          on: settings.showMoveNumbers,
          shortcut: shortcutLabels['toggle-move-numbers'],
          onToggle: () => updateSettings({ showMoveNumbers: !settings.showMoveNumbers }),
        })}
        {viewToggleRow({
          label: isZh ? '棋盤控制列' : 'Board controls',
          on: settings.showBoardControls,
          onToggle: () => updateSettings({ showBoardControls: !settings.showBoardControls }),
        })}
        {viewToggleRow({
          label: isZh ? '分析列' : 'Analysis bar',
          on: settings.showAnalysisBar,
          onToggle: () => updateSettings({ showAnalysisBar: !settings.showAnalysisBar }),
        })}
        {viewToggleRow({
          label: isZh ? '音效' : 'Sound',
          on: settings.soundEnabled,
          shortcut: shortcutLabels['toggle-sound'],
          onToggle: () => updateSettings({ soundEnabled: !settings.soundEnabled }),
          icon: settings.soundEnabled ? <FaVolumeUp /> : <FaVolumeMute />,
          extraClass: 'mobile-tools-redundant',
        })}
      </div>

      {/* Overlays and Themes column */}
      <div className="flex flex-col">
        <div className="px-3 py-2 text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider bg-[var(--ui-surface-2)]">{isZh ? '棋盤分析圖層' : 'Analysis Overlays'}</div>
        {viewToggleRow({
          label: isZh ? '分支子節點' : 'Children',
          on: settings.analysisShowChildren,
          shortcut: shortcutLabels['toggle-children'],
          onToggle: () => updateControls({ analysisShowChildren: !settings.analysisShowChildren }),
        })}
        {viewToggleRow({
          label: isZh ? '評估圓點' : 'Dots',
          on: settings.analysisShowEval,
          shortcut: shortcutLabels['toggle-eval'],
          onToggle: () => updateControls({ analysisShowEval: !settings.analysisShowEval }),
        })}
        {viewToggleRow({
          label: isZh ? 'AI 推薦選點' : 'Top moves',
          on: settings.analysisShowHints,
          shortcut: shortcutLabels['toggle-hints'],
          onToggle: () => updateControls({ analysisShowHints: !settings.analysisShowHints }),
          disabled: settings.analysisShowPolicy,
        })}
        {viewToggleRow({
          label: isZh ? '策略熱力圖' : 'Heatmap',
          on: settings.analysisShowPolicy,
          shortcut: shortcutLabels['toggle-policy'],
          onToggle: () => updateControls({ analysisShowPolicy: !settings.analysisShowPolicy }),
        })}
        {viewToggleRow({
          label: isZh ? '領地歸屬' : 'Territory',
          on: settings.analysisShowOwnership,
          shortcut: shortcutLabels['toggle-territory'],
          onToggle: () => updateControls({ analysisShowOwnership: !settings.analysisShowOwnership }),
        })}
        {viewToggleRow({
          label: isZh ? '局勢波動' : 'Swing',
          on: settings.analysisShowSwing,
          onToggle: () => updateControls({ analysisShowSwing: !settings.analysisShowSwing }),
        })}

        <div className="border-t border-[var(--ui-border)] w-full mt-auto" />
        <div className="px-3 py-2 text-xs font-semibold text-[var(--ui-text-muted)] uppercase tracking-wider bg-[var(--ui-surface-2)] w-full">{isZh ? '外觀主題' : 'Themes'}</div>
        <div className="flex flex-col p-3 gap-3">
          <div>
            <label htmlFor={VIEW_MENU_UI_THEME_ID} className="text-xs ui-text-faint mb-1 block">{isZh ? '介面主題' : 'UI theme'}</label>
            <select
              id={VIEW_MENU_UI_THEME_ID}
              value={settings.uiTheme}
              onChange={(e) => { updateSettings({ uiTheme: e.target.value as GameSettings['uiTheme'] }); closeViewMenuIfMobile(); }}
              className="w-full ui-input border rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              {UI_THEME_OPTIONS.map((theme) => <option key={theme.value} value={theme.value}>{theme.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={VIEW_MENU_BOARD_THEME_ID} className="text-xs ui-text-faint mb-1 block">{isZh ? '棋盤主題' : 'Board theme'}</label>
            <select
              id={VIEW_MENU_BOARD_THEME_ID}
              value={settings.boardTheme}
              onChange={(e) => { updateSettings({ boardTheme: e.target.value as GameSettings['boardTheme'] }); closeViewMenuIfMobile(); }}
              className="w-full ui-input border rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              {BOARD_THEME_OPTIONS.map((theme) => <option key={theme.value} value={theme.value}>{theme.label}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ui-bar ui-bar-height ui-bar-pad border-b flex flex-nowrap items-center gap-1 sm:gap-2 select-none overflow-visible min-w-0 w-full max-w-full">
      {/* Mobile menu */}
      {/* This component only renders inside the mobile shell, which also runs
          on wide-but-short windows. Gating on Tailwind's width-only `lg:` hid
          the only menu trigger there, leaving the drawer unreachable. */}
      <div className="desktop-shell:hidden shrink-0">
        <IconButton
          title="Menu"
          onClick={(event) => {
            const inputMode = event.detail === 0 ? 'keyboard' : 'pointer';
            setMobileMenuInputMode(inputMode);
            onOpenMenu(inputMode);
          }}
          className={topIconClass}
          suppressFocusTooltip={mobileMenuInputMode === 'pointer'}
        >
          <FaBars />
        </IconButton>
      </div>

      {/* Playing happens on the board tab, and the mobile panel header the
          clock used to live in is closed there — so a timed game showed no
          clock at all until you navigated away from the board. The left of
          this bar is empty on a phone, and the chip removes itself when the
          game has no time control, so it costs nothing the rest of the time. */}
      {isMobile && (
        <div className="mobile-top-timer shrink-0" data-mobile-top-timer="true">
          <Timer variant="status" />
        </div>
      )}

      {isMobile && moveCaption ? (
        <div
          className="min-w-0 flex-1 px-2 text-center text-sm font-semibold tabular-nums text-[var(--ui-text)]"
          data-mobile-move-caption="true"
          aria-live="polite"
        >
          {moveCaption}
        </div>
      ) : null}

      {/* Desktop file actions */}
      <div className="hidden desktop-shell:flex items-center gap-1 shrink-0">
        <IconButton title={quickNewGameTitle} onClick={onQuickNewGame} className={topIconClass}>
          <FaBolt />
        </IconButton>
        <IconButton title={withShortcut(isZh ? '新建對局' : 'New game', 'new-game')} onClick={onNewGame} className={topIconClass}>
          <FaPlus />
        </IconButton>
        <IconButton title={saveControlTitle} onClick={onSaveSgf} className={topIconClass}>
          <FaSave />
        </IconButton>
        <IconButton title={withShortcut(isZh ? '另存副本至棋譜庫' : 'Save copy to Library', 'save-library')} onClick={onSaveToLibrary} className={topIconClass}>
          <FaBook />
        </IconButton>
        <IconButton title={withShortcut(isZh ? '載入棋譜、照片或模型權重' : 'Load game, board photo, or model weights', 'open-sgf')} onClick={onLoadSgf} className={topIconClass}>
          <FaFolderOpen />
        </IconButton>
        <IconButton title={withShortcut(isZh ? '貼上 SGF／OGS' : 'Paste SGF / OGS', 'paste-sgf')} onClick={onPasteSgf} className={topIconClass}>
          <FaPaste />
        </IconButton>
        <IconButton title={isZh ? '拍照辨識棋盤' : 'Photo Board'} onClick={onScanBoard} className={topIconClass}>
          <FaCamera />
        </IconButton>
      </div>

      {/* Divider */}
      <div className="hidden desktop-shell:block h-6 w-px bg-[var(--ui-border)] shrink-0" />

      <div className="hidden desktop-shell:block flex-1 min-w-2" />

      {/* Engine status. `xl:` is a width, and this bar's shell is chosen by
          width *and* height — so at 1280x460 it appeared beside the analysis
          command bar's own status, which docks in that layout's right margin:
          the same "Loading · WebGPU", twice, 980px apart. The command bar owns
          the reading whenever it is up; this badge covers the rest. */}
      {!analysisCommandBarVisible && (
        <EngineStatusBadge
          label={engineMeta}
          title={engineMetaTitle}
          dotClass={engineDot}
          tone={engineError ? 'error' : 'default'}
          variant="pill"
          showErrorTag={!!engineError}
          className="hidden xl:flex shrink min-w-0"
          maxWidthClassName="max-w-[180px]"
        />
      )}

      {/* Analysis badges */}
      <div className="hidden 2xl:flex items-center gap-1.5 text-xs shrink-0">
        {winRateLabel && (
          <div className="px-2 py-0.5 rounded-md ui-success-soft border text-[var(--ui-success)] font-medium">
            {isZh ? `黑勝率 ${winRateLabel}` : `B win ${winRateLabel}`}
          </div>
        )}
        {scoreLeadLabel && (
          <div className="px-2 py-0.5 rounded-md bg-[var(--ui-warning-soft)] border border-[var(--ui-warning)] text-[var(--ui-warning)] font-medium">
            {isZh ? `目差 ${scoreLeadLabel}` : `Score ${scoreLeadLabel}`}
          </div>
        )}
        {pointsLostLabel && (
          <div className="px-2 py-0.5 rounded-md ui-danger-soft border text-[var(--ui-danger)] font-medium">
            Δ {pointsLostLabel}
          </div>
        )}
      </div>

      {/* Mode badges */}
      <div className="hidden 2xl:flex items-center gap-1.5 shrink-0">
        {regionOfInterest && (
          <button
            type="button"
            className="px-2 py-0.5 rounded-md border ui-success-soft text-xs font-semibold hover:brightness-110 transition-colors"
            title="Region of interest active (tap to clear)"
            onClick={() => setRegionOfInterest(null)}
          >
            ROI
          </button>
        )}
        {isInsertMode && (
          /* The count, and a warning tone on an odd one: the continuation can
             only follow an even number of inserted moves, and the store only
             said so once it was too late to add another. */
          <div
            className={[
              'px-2 py-0.5 rounded-md border text-xs font-semibold',
              insertProgress.warn
                ? 'border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] text-[var(--ui-warning)]'
                : 'ui-accent-soft',
            ].join(' ')}
            title={insertProgress.title}
            aria-label={insertProgress.title}
            data-insert-progress={insertProgress.warn ? 'odd' : 'even'}
          >
            {insertProgress.label}
          </div>
        )}
        {isEditMode && (
          <div className="px-2 py-0.5 rounded-md border border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] text-[var(--ui-warning)] text-xs font-semibold">
            {isZh ? '編輯中' : 'Edit'}
          </div>
        )}
      </div>

      {/* 手機版頂部列：漢堡選單在左；右側為 AI 引擎捷徑＋完整設定齒輪 */}
      <div className="flex items-center gap-1.5 shrink-0" style={{ marginLeft: 'auto' }}>
        {isMobile ? (
          <>
            {onAiEngineSettings ? (
              <div data-mobile-ai-engine-button="true">
                <IconButton
                  title={settings.appLocale === 'en' ? 'AI Engine Settings' : 'AI 引擎設定'}
                  onClick={onAiEngineSettings}
                  className={topIconClass}
                >
                  <FaRobot size={16} aria-hidden="true" />
                </IconButton>
              </div>
            ) : null}
            <div data-mobile-settings-button="true">
              <IconButton
                title={settings.appLocale === 'en' ? 'Settings' : '完整設定'}
                onClick={onSettings}
                className={topIconClass}
              >
                <FaCog size={16} aria-hidden="true" />
              </IconButton>
            </div>
          </>
        ) : (
          <>
            <div className="hidden 2xl:flex items-center gap-1.5">
              <IconButton title={withShortcut(isZh ? '指令面板' : 'Command palette', 'command-palette')} onClick={onCommandPalette} className={topIconClass}>
                <FaSearch />
              </IconButton>
              <IconButton title={withShortcut(isZh ? '設定' : 'Settings', 'settings-modal')} onClick={onSettings} className={topIconClass}>
                <FaCog />
              </IconButton>
              <IconButton title={withShortcut(isZh ? '快捷鍵說明' : 'Keyboard shortcuts', 'keyboard-help')} onClick={onKeyboardHelp} className={topIconClass}>
                <FaKeyboard />
              </IconButton>
            </div>
            <div
              className="relative"
              data-menu-popover
            >
              <button
                ref={viewMenuButtonRef}
                type="button"
                className="px-2 py-1 rounded-lg sm:px-2.5 sm:py-1.5 bg-[var(--ui-surface)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap"
                onClick={() => {
                  setViewMenuOpen(!viewMenuOpen);
                }}
                title={isZh ? '檢視選項' : 'View options'}
                aria-haspopup="dialog"
                aria-expanded={viewMenuOpen}
                aria-controls={viewPopoverId}
              >
                <FaSlidersH size={14} /> {isZh ? '檢視' : 'View'} <FaChevronDown size={10} className="opacity-80" />
              </button>
              {viewMenuOpen && (
                <div
                  id={viewPopoverId}
                  className="absolute right-0 top-full mt-2 w-[512px] ui-panel border rounded-lg shadow-xl overflow-hidden z-50"
                  role="dialog"
                  aria-modal="false"
                  aria-labelledby={viewPopoverTitleId}
                  data-top-view-menu="true"
                >
                  <div id={viewPopoverTitleId} className="sr-only">View options</div>
                  {desktopViewMenu}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
