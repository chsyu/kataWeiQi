import React from 'react';
import {
  FaTimes,
  FaPlay,
  FaSave,
  FaFolderOpen,
  FaCog,
  FaAlignLeft,
  FaCopy,
  FaImage,
  FaLink,
  FaPaste,
  FaKeyboard,
  FaHome,
  FaCamera,
  FaInfoCircle,
  FaBook,
  FaBolt,
  FaSearch,
  FaTrophy,
  FaGraduationCap,
  FaBalanceScale,
  FaBullseye,
  FaRedo,
  FaPuzzlePiece,
} from 'react-icons/fa';
import { APP_BUILD_LABEL, APP_COMMIT_URL } from '../../utils/appInfo';
import { useEscapeToClose } from '../../hooks/useEscapeToClose';
import { useShortcutLabels } from '../../hooks/useShortcutLabels';
import { formatRecentLibraryFileDetail, type LibraryFile } from '../../utils/library';
import { getQuickNewGameWarning } from '../../utils/quickNewGame';
import { APP_LOCALE_OPTIONS, getAppLocaleOption } from '../../utils/locales';
import { BOARD_THEME_OPTIONS } from '../../utils/boardThemes';
import { getUiText, resolveUiLanguage } from '../../utils/uiText';
import type { AppLocaleId, BoardSize, BoardThemeId, GameSettings } from '../../types';

const MENU_DRAWER_SHORTCUT_IDS = ['new-game', 'save-sgf', 'save-library', 'open-sgf', 'copy-sgf', 'paste-sgf', 'command-palette', 'settings-modal', 'keyboard-help'] as const;

const menuActionGrid = 'grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)]';
const menuAction = 'flex min-h-11 min-w-0 w-full items-center gap-2 bg-[var(--ui-panel)] px-3 py-2 text-left hover:bg-[var(--ui-surface-2)]';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  initialFocusInputMode?: 'pointer' | 'keyboard';
  onHome?: () => void;
  onQuickNewGame: () => void;
  onNewGame: () => void;
  onSave: () => void;
  saveLabel?: string;
  onSaveToLibrary: () => void;
  onLoad: () => void;
  onScanBoard: () => void;
  onScoreQuiz?: () => void;
  onRankLadder?: () => void;
  onProGames?: () => void;
  onLessons?: () => void;
  onGuessMove?: () => void;
  onDrillMistakes?: () => void;
  onProblem?: () => void;
  onCopy: () => void;
  onCopyText: () => void;
  onCopyShareLink: () => void;
  onCopyBoardImage: () => void;
  onPaste: () => void;
  onSettings: () => void;
  onCommandPalette: () => void;
  onKeyboardHelp: () => void;
  onAbout: () => void;
  appLocale?: AppLocaleId;
  onLocaleChange?: (locale: AppLocaleId) => void;
  quickNewGameBoardSize?: BoardSize;
  quickNewGameHandicap?: number;
  recentItems?: LibraryFile[];
  /** 'featured' when the list is the bundled games, not the player's own. */
  recentKind?: 'recent' | 'featured';
  onOpenRecent?: (item: LibraryFile) => void;
  /** 手機抽屜內快速設定（集中收納常用開關、棋盤風格與 AI 思考次數） */
  settings?: Pick<GameSettings, 'showCoordinates' | 'showMoveNumbers' | 'soundEnabled' | 'katagoVisits' | 'boardTheme'>;
  onUpdateSettings?: (partial: Partial<GameSettings>) => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  onClose,
  initialFocusInputMode = 'keyboard',
  onHome,
  onQuickNewGame,
  onNewGame,
  onSave,
  saveLabel = 'Save SGF',
  onSaveToLibrary,
  onLoad,
  onScanBoard,
  onScoreQuiz,
  onRankLadder,
  onProGames,
  onLessons,
  onGuessMove,
  onDrillMistakes,
  onProblem,
  onCopy,
  onCopyText,
  onCopyShareLink,
  onCopyBoardImage,
  onPaste,
  onSettings,
  onCommandPalette,
  onKeyboardHelp,
  onAbout,
  appLocale = 'zh-TW',
  onLocaleChange,
  quickNewGameBoardSize = 19,
  quickNewGameHandicap = 0,
  recentItems = [],
  recentKind = 'recent',
  onOpenRecent,
  settings,
  onUpdateSettings,
}) => {
  const ui = getUiText(appLocale).menu;
  const uiLang = resolveUiLanguage(appLocale);
  const resolvedSaveLabel = saveLabel === 'Save SGF' ? ui.saveSgf : saveLabel;
  const shortcutLabels = useShortcutLabels(MENU_DRAWER_SHORTCUT_IDS);
  const quickNewGameWarning = getQuickNewGameWarning(quickNewGameBoardSize, quickNewGameHandicap);
  const activeLocale = getAppLocaleOption(appLocale);
  const drawerRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const focusInputModeRef = React.useRef<'pointer' | 'keyboard'>('keyboard');
  const [focusInputMode, setFocusInputMode] = React.useState<'pointer' | 'keyboard'>('keyboard');
  const [showScrollHint, setShowScrollHint] = React.useState(false);
  const updateScrollHint = React.useCallback(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    setShowScrollHint(drawer.scrollTop + drawer.clientHeight < drawer.scrollHeight - 4);
  }, []);
  useEscapeToClose(onClose, open);

  React.useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const updateFocusInputMode = (mode: 'pointer' | 'keyboard') => {
      focusInputModeRef.current = mode;
      setFocusInputMode(mode);
    };
    updateFocusInputMode(initialFocusInputMode);
    const focusableSelector = [
      'a[href]:not([tabindex="-1"])',
      'button:not([disabled]):not([tabindex="-1"])',
      'input:not([disabled]):not([tabindex="-1"])',
      'select:not([disabled]):not([tabindex="-1"])',
      'textarea:not([disabled]):not([tabindex="-1"])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');

    const focusCloseButton = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
      updateScrollHint();
    });

    const notePointerInput = () => updateFocusInputMode('pointer');
    const keepFocusInDrawer = (event: KeyboardEvent) => {
      updateFocusInputMode('keyboard');
      if (event.key !== 'Tab' || event.defaultPrevented) return;

      const drawer = drawerRef.current;
      if (!drawer) return;
      const focusableElements = Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector)).filter((element) => element.getClientRects().length > 0);
      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }

      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !drawer.contains(activeElement))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (activeElement === last || !drawer.contains(activeElement))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('pointerdown', notePointerInput, true);
    document.addEventListener('keydown', keepFocusInDrawer, true);
    return () => {
      window.cancelAnimationFrame(focusCloseButton);
      document.removeEventListener('pointerdown', notePointerInput, true);
      document.removeEventListener('keydown', keepFocusInDrawer, true);
      if (previouslyFocused?.isConnected) {
        const restoredMode = focusInputModeRef.current;
        const clearRestoredFocusOrigin = () => {
          previouslyFocused.classList.remove('menu-drawer-pointer-focus');
          previouslyFocused.removeAttribute('data-menu-restored-focus-origin');
          previouslyFocused.removeEventListener('blur', clearRestoredFocusOrigin);
          document.removeEventListener('keydown', clearRestoredFocusOrigin, true);
          document.removeEventListener('pointerdown', clearRestoredFocusOrigin, true);
        };
        previouslyFocused.classList.toggle('menu-drawer-pointer-focus', restoredMode === 'pointer');
        previouslyFocused.setAttribute('data-menu-restored-focus-origin', restoredMode);
        previouslyFocused.addEventListener('blur', clearRestoredFocusOrigin);
        document.addEventListener('keydown', clearRestoredFocusOrigin, true);
        document.addEventListener('pointerdown', clearRestoredFocusOrigin, true);
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [initialFocusInputMode, open, updateScrollHint]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="menu-title" data-menu-focus-origin={focusInputMode}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={drawerRef}
        className="absolute left-0 top-0 h-full w-[90vw] max-w-sm ui-panel border-r shadow-xl px-3 pt-0 pb-3 overflow-y-auto overscroll-contain mobile-safe-inset mobile-safe-area-bottom"
        data-menu-drawer-panel="true"
        onScroll={updateScrollHint}
      >
        {/* A sticky header sticks inside its scroller's padding, so with the
            panel's 12px top padding it rode 12px down with the menu scrolling
            through the gap above it. The panel has no top padding; the header
            carries it, with the notch inset the panel's padding used to drop. */}
        <div
          className="sticky top-0 z-10 -mx-3 mb-3 flex items-start justify-between gap-3 border-b border-[var(--ui-border)] bg-[var(--ui-panel)] px-3 pb-3"
          style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
          data-menu-header="true"
        >
          <div className="min-w-0">
            <h2 className="text-lg font-semibold" id="menu-title">
              {ui.title}
            </h2>
            <div className="mt-1 text-[0.6875rem] ui-text-faint">
              {APP_COMMIT_URL ? (
                <a
                  href={APP_COMMIT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block max-w-full truncate hover:text-[var(--ui-text)]"
                  title={`Open build commit: ${APP_BUILD_LABEL}`}
                  aria-label={`Open build commit ${APP_BUILD_LABEL}`}
                  data-menu-build-link="true"
                >
                  {APP_BUILD_LABEL}
                </a>
              ) : (
                <span className="block max-w-full truncate">{APP_BUILD_LABEL}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            className={[
              'ui-control grid shrink-0 place-items-center rounded-lg ui-text-muted hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
              focusInputMode === 'pointer' ? 'menu-drawer-pointer-focus' : '',
            ].join(' ')}
            onClick={onClose}
            aria-label={ui.closeMenu}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-4" aria-label={ui.mainMenuAria} data-menu-nav="true">
          <div>
            <div className="px-3 text-xs uppercase tracking-wide ui-text-faint mb-2">{ui.sectionGame}</div>
            <div className={menuActionGrid} data-menu-action-grid="game">
              {onHome && (
                <button
                  type="button"
                  className={menuAction}
                  onClick={() => {
                    onHome();
                    onClose();
                  }}
                  aria-label={ui.home}
                >
                  <span className="flex items-center gap-2">
                    <FaHome aria-hidden="true" /> {ui.home}
                  </span>
                </button>
              )}
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onNewGame();
                  onClose();
                }}
                aria-label={`${ui.newGame}, ${shortcutLabels['new-game']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaPlay className="shrink-0" aria-hidden="true" /> {ui.newGame}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['new-game']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onQuickNewGame();
                  onClose();
                }}
                aria-label={quickNewGameWarning}
                title={quickNewGameWarning}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaBolt className="shrink-0" aria-hidden="true" /> {ui.quickNewGame}
                </span>
                <span className="mobile-shortcut-hint text-xs ui-text-faint">{ui.defaultsBadge}</span>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onSave();
                  onClose();
                }}
                aria-label={`${resolvedSaveLabel}, ${shortcutLabels['save-sgf']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaSave className="shrink-0" aria-hidden="true" /> {resolvedSaveLabel}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['save-sgf']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onSaveToLibrary();
                  onClose();
                }}
                aria-label={`${ui.saveCopyToLibrary}, ${shortcutLabels['save-library']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaBook className="shrink-0" aria-hidden="true" /> {ui.saveCopyToLibrary}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['save-library']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onLoad();
                  onClose();
                }}
                aria-label={`${ui.openSgfModel}, ${shortcutLabels['open-sgf']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaFolderOpen className="shrink-0" aria-hidden="true" /> {ui.openSgfModel}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['open-sgf']}</kbd>
              </button>
              <button
                type="button"
                className={menuAction}
                onClick={() => {
                  onScanBoard();
                  onClose();
                }}
                aria-label={ui.photoBoard}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaCamera className="shrink-0" aria-hidden="true" /> {ui.photoBoard}
                </span>
              </button>
            </div>
          </div>
          <div>
            <div className="px-3 text-xs uppercase tracking-wide ui-text-faint mb-2">{ui.sectionEdit}</div>
            <div className={menuActionGrid} data-menu-action-grid="edit">
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onCopy();
                  onClose();
                }}
                aria-label={`${ui.copySgf}, ${shortcutLabels['copy-sgf']}`}
              >
                <span className="flex items-center gap-2">
                  <FaCopy aria-hidden="true" /> {ui.copySgf}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['copy-sgf']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onPaste();
                  onClose();
                }}
                aria-label={`${ui.pasteSgfOgs}, ${shortcutLabels['paste-sgf']}`}
              >
                <span className="flex items-center gap-2">
                  <FaPaste aria-hidden="true" /> {ui.pasteSgfOgs}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['paste-sgf']}</kbd>
              </button>
              {/* A phone had no way to send anyone a position at all: the
                  share link and the board image were in the command palette
                  and nowhere else, and pasting a board into a message is more
                  of a phone job than a desktop one. */}
              <button
                type="button"
                className={menuAction}
                onClick={() => {
                  onCopyShareLink();
                  onClose();
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaLink className="shrink-0" aria-hidden="true" /> {ui.copyShareLink}
                </span>
              </button>
              <button
                type="button"
                className={menuAction}
                onClick={() => {
                  onCopyBoardImage();
                  onClose();
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaImage className="shrink-0" aria-hidden="true" /> {ui.copyBoardImage}
                </span>
              </button>
              {/* Spans the row: the label is longer than any above it, and a
                  fifth item in a two-column grid would otherwise sit beside a
                  gap. */}
              <button
                type="button"
                className={`${menuAction} col-span-2`}
                onClick={() => {
                  onCopyText();
                  onClose();
                }}
              >
                <span className="flex items-center gap-2">
                  <FaAlignLeft aria-hidden="true" /> {ui.copyPositionAsText}
                </span>
              </button>
            </div>
          </div>
          {(onLessons || onScoreQuiz || onRankLadder || onProGames || onGuessMove || onProblem || onDrillMistakes) && (
            <div>
              <div className="px-3 text-xs uppercase tracking-wide ui-text-faint mb-2">{ui.sectionStudy}</div>
              <div className={menuActionGrid} data-menu-action-grid="study">
                {onLessons && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onLessons();
                      onClose();
                    }}
                  >
                    <FaGraduationCap aria-hidden="true" /> {ui.lessons}
                  </button>
                )}
                {onScoreQuiz && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onScoreQuiz();
                      onClose();
                    }}
                  >
                    <FaBalanceScale aria-hidden="true" /> {ui.scoreQuiz}
                  </button>
                )}
                {onDrillMistakes && (
                  <button
                    type="button"
                    className={menuAction}
                    title={ui.drillMistakes}
                    onClick={() => {
                      onDrillMistakes();
                      onClose();
                    }}
                  >
                    <FaRedo aria-hidden="true" /> {ui.drillMistakes}
                  </button>
                )}
                {onGuessMove && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onGuessMove();
                      onClose();
                    }}
                  >
                    <FaBullseye aria-hidden="true" /> {ui.guessMove}
                  </button>
                )}
                {onProblem && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onProblem();
                      onClose();
                    }}
                  >
                    <FaPuzzlePiece aria-hidden="true" /> {ui.problemPractice}
                  </button>
                )}
                {onRankLadder && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onRankLadder();
                      onClose();
                    }}
                  >
                    <FaTrophy aria-hidden="true" /> {ui.rankLadder}
                  </button>
                )}
                {onProGames && (
                  <button
                    type="button"
                    className={menuAction}
                    onClick={() => {
                      onProGames();
                      onClose();
                    }}
                  >
                    <FaBook aria-hidden="true" /> {ui.proGameLibrary}
                  </button>
                )}
              </div>
            </div>
          )}
          <div>
            <div className="px-3 text-xs uppercase tracking-wide ui-text-faint mb-2">{ui.sectionSettings}</div>
            {/* 介面語言快速切換（繁體中文 / English） */}
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] px-3 py-2">
              <span className="text-xs font-medium text-[var(--ui-text)]">{ui.languageLabel}</span>
              <div className="flex items-center gap-1" role="group" aria-label={ui.languageLabel}>
                <button
                  type="button"
                  aria-pressed={uiLang === 'zh-TW'}
                  onClick={() => onLocaleChange?.('zh-TW')}
                  className={[
                    'min-h-8 rounded px-2.5 py-1 text-xs font-medium border transition-colors',
                    uiLang === 'zh-TW'
                      ? 'bg-[var(--ui-accent)] text-white border-transparent'
                      : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                  ].join(' ')}
                >
                  {ui.languageZhTw}
                </button>
                <button
                  type="button"
                  aria-pressed={uiLang === 'en'}
                  onClick={() => onLocaleChange?.('en')}
                  className={[
                    'min-h-8 rounded px-2.5 py-1 text-xs font-medium border transition-colors',
                    uiLang === 'en'
                      ? 'bg-[var(--ui-accent)] text-white border-transparent'
                      : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                  ].join(' ')}
                >
                  {ui.languageEn}
                </button>
              </div>
            </div>
            {settings && onUpdateSettings && (
              <div className="mb-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] p-2.5 flex flex-col gap-2" data-menu-quick-settings="true">
                {/* 棋盤與棋子風格快速選擇（預設 KaTrain 經典竹紋） */}
                <label htmlFor="menu-board-theme" className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--ui-text-muted)] shrink-0">{ui.boardThemeLabel}</span>
                  <select
                    id="menu-board-theme"
                    value={settings.boardTheme}
                    onChange={(event) => onUpdateSettings({ boardTheme: event.target.value as BoardThemeId })}
                    className="ui-input min-h-9 max-w-[11rem] rounded border px-2 py-1 text-xs text-[var(--ui-text)]"
                    data-menu-board-theme="true"
                  >
                    {BOARD_THEME_OPTIONS.map((theme) => (
                      <option key={theme.value} value={theme.value}>
                        {theme.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[var(--ui-border)]">
                  <button
                    type="button"
                    aria-pressed={settings.showCoordinates}
                    onClick={() => onUpdateSettings({ showCoordinates: !settings.showCoordinates })}
                    className={[
                      'min-h-10 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                      settings.showCoordinates
                        ? 'bg-[var(--ui-accent)]/20 text-[var(--ui-accent)] border-[var(--ui-accent)]/40'
                        : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
                    ].join(' ')}
                  >
                    {ui.coordsLabel} {settings.showCoordinates ? ui.onLabel : ui.offLabel}
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.showMoveNumbers}
                    onClick={() => onUpdateSettings({ showMoveNumbers: !settings.showMoveNumbers })}
                    className={[
                      'min-h-10 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                      settings.showMoveNumbers
                        ? 'bg-[var(--ui-accent)]/20 text-[var(--ui-accent)] border-[var(--ui-accent)]/40'
                        : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
                    ].join(' ')}
                  >
                    {ui.moveNumbersLabel} {settings.showMoveNumbers ? ui.onLabel : ui.offLabel}
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.soundEnabled}
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                    className={[
                      'min-h-10 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                      settings.soundEnabled
                        ? 'bg-[var(--ui-accent)]/20 text-[var(--ui-accent)] border-[var(--ui-accent)]/40'
                        : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
                    ].join(' ')}
                  >
                    {ui.soundLabel} {settings.soundEnabled ? ui.onLabel : ui.offLabel}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--ui-border)]">
                  <span className="text-xs text-[var(--ui-text-muted)]">{ui.aiVisitsLabel}</span>
                  <div className="flex items-center gap-1">
                    {[150, 300, 800].map((visits) => (
                      <button
                        key={visits}
                        type="button"
                        aria-pressed={settings.katagoVisits === visits}
                        onClick={() => onUpdateSettings({ katagoVisits: visits })}
                        className={[
                          'min-h-8 rounded px-2 py-1 text-xs font-mono tabular-nums border transition-colors',
                          settings.katagoVisits === visits
                            ? 'bg-[var(--ui-accent)] text-white border-transparent'
                            : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                        ].join(' ')}
                      >
                        {visits}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <label htmlFor="menu-app-locale" className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm text-[var(--ui-text)]">{ui.languageLabel}</span>
                <span className="text-xs ui-text-faint truncate">{activeLocale.nativeLabel}</span>
              </span>
              <select
                id="menu-app-locale"
                value={activeLocale.value}
                onChange={(event) => onLocaleChange?.(event.target.value as AppLocaleId)}
                className="ui-input min-h-11 max-w-[9rem] rounded border px-2 py-1 text-sm text-[var(--ui-text)]"
                data-menu-locale="true"
              >
                {APP_LOCALE_OPTIONS.map((locale) => (
                  <option key={locale.value} value={locale.value}>
                    {locale.nativeLabel}
                  </option>
                ))}
              </select>
            </label>
            <div className={menuActionGrid} data-menu-action-grid="settings">
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onCommandPalette();
                  onClose();
                }}
                aria-label={`${ui.commandPalette}, ${shortcutLabels['command-palette']}`}
              >
                <span className="flex items-center gap-2">
                  <FaSearch aria-hidden="true" /> {ui.commandPalette}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['command-palette']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onSettings();
                  onClose();
                }}
                aria-label={`${ui.allSettings}, ${shortcutLabels['settings-modal']}`}
              >
                <span className="flex items-center gap-2">
                  <FaCog aria-hidden="true" /> {ui.allSettings}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['settings-modal']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onKeyboardHelp();
                  onClose();
                }}
                aria-label={`${ui.keyboardShortcuts}, ${shortcutLabels['keyboard-help']}`}
              >
                <span className="flex items-center gap-2">
                  <FaKeyboard aria-hidden="true" /> {ui.keyboardShortcuts}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['keyboard-help']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onAbout();
                  onClose();
                }}
                aria-label={ui.about}
              >
                <span className="flex items-center gap-2">
                  <FaInfoCircle aria-hidden="true" /> {ui.about}
                </span>
                <span className="text-xs ui-text-faint">Build</span>
              </button>
            </div>
          </div>
        </nav>

        {recentItems.length > 0 && onOpenRecent && (
          <div className="mt-2 border-t border-[var(--ui-border)] pt-2 space-y-2" data-menu-recent="true">
            <div className="text-xs ui-text-faint px-3 uppercase tracking-wide">{recentKind === 'featured' ? 'Famous games' : 'Recent'}</div>
            <div className="space-y-1">
              {recentItems.slice(0, 3).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="w-full text-left px-3 py-2 rounded hover:bg-[var(--ui-surface-2)] text-sm text-[var(--ui-text)]"
                  onClick={() => {
                    onOpenRecent(item);
                    onClose();
                  }}
                >
                  <div className="truncate">{item.name}</div>
                  <div className="text-[0.6875rem] ui-text-faint">
                    {formatRecentLibraryFileDetail(item, recentKind)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div
        className={[
          'pointer-events-none absolute bottom-0 left-0 h-10 w-[90vw] max-w-sm',
          'bg-gradient-to-t from-[var(--ui-panel)] via-[var(--ui-panel)]/80 to-transparent',
          'transition-opacity duration-150',
          showScrollHint ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        aria-hidden="true"
        data-menu-scroll-hint="true"
      />
    </div>
  );
};
