import React from 'react';
import {
  FaTimes,
  FaSave,
  FaFolderOpen,
  FaCog,
  FaCopy,
  FaPaste,
  FaHome,
  FaCamera,
  FaInfoCircle,
  FaBook,
  FaBolt,
  FaSun,
  FaVolumeMute,
  FaVolumeUp,
  FaPlus,
  FaGraduationCap,
  FaChartLine,
  FaRobot,
} from 'react-icons/fa';
import { APP_INFO, APP_VERSION_LABEL } from '../../utils/appInfo';
import { useEscapeToClose } from '../../hooks/useEscapeToClose';
import { useShortcutLabels } from '../../hooks/useShortcutLabels';
import { formatRecentLibraryFileDetail, type LibraryFile } from '../../utils/library';
import { getQuickNewGameWarning } from '../../utils/quickNewGame';
import { getUiText, resolveUiLanguage } from '../../utils/uiText';
import type { AppLocaleId, BoardSize, GameSettings } from '../../types';

const MENU_DRAWER_SHORTCUT_IDS = ['new-game', 'save-sgf', 'save-library', 'open-sgf', 'copy-sgf', 'paste-sgf', 'settings-modal'] as const;

const menuActionGrid = 'grid grid-cols-2 overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)]';
const menuAction = 'flex min-h-11 min-w-0 w-full items-center gap-2 bg-[var(--ui-panel)] px-3 py-2 text-left hover:bg-[var(--ui-surface-2)]';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  initialFocusInputMode?: 'pointer' | 'keyboard';
  onHome?: () => void;
  onLearning?: () => void;
  onPerformanceReport?: () => void;
  onQuickNewGame: () => void;
  onNewGame: () => void;
  onSave: () => void;
  saveLabel?: string;
  onSaveToLibrary: () => void;
  onLoad: () => void;
  onScanBoard: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onSettings: () => void;
  /** 開啟設定並直接定位 AI 引擎／模型。 */
  onAiEngineSettings?: () => void;
  onAbout: () => void;
  appLocale?: AppLocaleId;
  onLocaleChange?: (locale: AppLocaleId) => void;
  quickNewGameBoardSize?: BoardSize;
  quickNewGameHandicap?: number;
  recentItems?: LibraryFile[];
  /** 'featured' when the list is the bundled games, not the player's own. */
  recentKind?: 'recent' | 'featured';
  onOpenRecent?: (item: LibraryFile) => void;
  /** 抽屜內快速切換：淺色模式、靜音 */
  settings?: Pick<GameSettings, 'soundEnabled' | 'uiTheme'>;
  onUpdateSettings?: (partial: Partial<GameSettings>) => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  onClose,
  initialFocusInputMode = 'keyboard',
  onHome,
  onLearning,
  onPerformanceReport,
  onQuickNewGame,
  onNewGame,
  onSave,
  saveLabel = 'Save SGF',
  onSaveToLibrary,
  onLoad,
  onScanBoard,
  onCopy,
  onPaste,
  onSettings,
  onAiEngineSettings,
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
  const isLightMode = settings?.uiTheme === 'light';
  const isMuted = settings ? !settings.soundEnabled : false;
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
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold" id="menu-title">
              {ui.title}
            </h2>
            <span
              className="rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-1.5 py-0.5 text-[0.6875rem] font-mono tabular-nums ui-text-muted"
              data-menu-version-badge="true"
              title={APP_VERSION_LABEL}
            >
              {APP_VERSION_LABEL}
            </span>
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
              {onLearning && (
                <button
                  type="button"
                  className={menuAction}
                  onClick={() => {
                    onLearning();
                    onClose();
                  }}
                  aria-label={ui.learningMode}
                  data-menu-learning="true"
                >
                  <span className="flex items-center gap-2">
                    <FaGraduationCap aria-hidden="true" /> {ui.learningMode}
                  </span>
                </button>
              )}
              {onPerformanceReport && (
                <button
                  type="button"
                  className={menuAction}
                  onClick={() => {
                    onPerformanceReport();
                    onClose();
                  }}
                  aria-label={ui.performanceReport}
                  data-menu-performance-report="true"
                >
                  <span className="flex items-center gap-2">
                    <FaChartLine aria-hidden="true" /> {ui.performanceReport}
                  </span>
                </button>
              )}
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
                  onNewGame();
                  onClose();
                }}
                aria-label={`${ui.newGame}, ${shortcutLabels['new-game']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaPlus className="shrink-0" aria-hidden="true" /> {ui.newGame}
                </span>
                <kbd className="mobile-shortcut-hint text-xs ui-text-faint">{shortcutLabels['new-game']}</kbd>
              </button>
              <button
                type="button"
                className={`${menuAction} justify-between`}
                onClick={() => {
                  onLoad();
                  onClose();
                }}
                aria-label={`${ui.openSgf}, ${shortcutLabels['open-sgf']}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FaFolderOpen className="shrink-0" aria-hidden="true" /> {ui.openSgf}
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
            </div>
          </div>

          <div>
            <div className="px-3 text-xs uppercase tracking-wide ui-text-faint mb-2">{ui.sectionSettings}</div>
            <div className={menuActionGrid} data-menu-action-grid="settings">
              {settings && onUpdateSettings && (
                <>
                  <button
                    type="button"
                    className={menuAction}
                    aria-pressed={isLightMode}
                    data-menu-light-mode="true"
                    onClick={() => onUpdateSettings({ uiTheme: isLightMode ? 'noir' : 'light' })}
                  >
                    <span className="flex items-center gap-2">
                      <FaSun aria-hidden="true" /> {ui.lightMode}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={menuAction}
                    aria-pressed={isMuted}
                    data-menu-mute="true"
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  >
                    <span className="flex items-center gap-2">
                      {isMuted ? <FaVolumeMute aria-hidden="true" /> : <FaVolumeUp aria-hidden="true" />}
                      {isMuted ? ui.unmuteSound : ui.muteSound}
                    </span>
                  </button>
                </>
              )}
              {onAiEngineSettings ? (
                <button
                  type="button"
                  className={menuAction}
                  data-menu-ai-engine="true"
                  onClick={() => {
                    onAiEngineSettings();
                    onClose();
                  }}
                  aria-label={ui.aiEngineSettings}
                >
                  <span className="flex items-center gap-2">
                    <FaRobot aria-hidden="true" /> {ui.aiEngineSettings}
                  </span>
                </button>
              ) : null}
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
                className={menuAction}
                onClick={() => {
                  onAbout();
                  onClose();
                }}
                aria-label={ui.about}
              >
                <span className="flex items-center gap-2">
                  <FaInfoCircle aria-hidden="true" /> {ui.about}
                </span>
              </button>
            </div>

            {/* 介面語言快速切換（繁體中文 / English） */}
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] px-3 py-2">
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
                    {formatRecentLibraryFileDetail(item, recentKind, uiLang)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 border-t border-[var(--ui-border)] pt-3 px-1" data-menu-version-footer="true">
          <button
            type="button"
            className="w-full text-left px-2 py-1 text-xs ui-text-faint hover:text-[var(--ui-text)]"
            onClick={() => {
              onAbout();
              onClose();
            }}
            aria-label={ui.about}
          >
            {ui.versionFooter(APP_INFO.version)}
          </button>
        </div>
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
