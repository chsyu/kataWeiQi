import React from 'react';
import { FaBug, FaExternalLinkAlt, FaTimes } from 'react-icons/fa';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { useGameStore } from '../store/gameStore';
import { APP_COMMIT_URL, APP_INFO, APP_ISSUE_REPORT_URL, APP_REPOSITORY_URL } from '../utils/appInfo';
import { resolveUiLanguage } from '../utils/uiText';

interface AboutDialogProps {
  onClose: () => void;
  returnFocus?: HTMLElement | null;
  /** 測試可覆寫語系；預設讀取 store.settings.appLocale */
  appLocaleOverride?: 'en' | 'zh-TW';
}

const AboutRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="about-dialog-row flex items-center justify-between gap-3 border-b border-[var(--ui-border)] py-2 last:border-b-0">
    <span className="text-xs font-semibold uppercase tracking-wide ui-text-faint">{label}</span>
    <div className="min-w-0 text-right text-sm font-medium text-[var(--ui-text)]">{children}</div>
  </div>
);

const AboutLink: React.FC<{ href: string; children: React.ReactNode; className?: string }> = ({
  href,
  children,
  className,
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className={[
      'inline-flex min-h-11 min-w-0 items-center gap-1.5 text-[var(--ui-accent)] hover:text-[var(--ui-text)]',
      className ?? '',
    ].join(' ')}
  >
    <span className="truncate">{children}</span>
    <FaExternalLinkAlt className="shrink-0 text-[0.625rem]" aria-hidden="true" />
  </a>
);

export const AboutDialog: React.FC<AboutDialogProps> = ({ onClose, returnFocus, appLocaleOverride }) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isZh = resolveUiLanguage(appLocaleOverride ?? appLocale) === 'zh-TW';
  const buildDate = APP_INFO.commitDate || (isZh ? '未知' : 'unknown');
  useEscapeToClose(onClose);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>(true, { returnFocus });

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 mobile-safe-inset mobile-safe-area-bottom"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      // The visible heading is the product name, which is right for the panel
      // but announces this dialog as "kata圍棋" — indistinguishable from the
      // app itself, where every sibling dialog says what it is. Name it after
      // the command that opens it; the heading still reads as before, and the
      // accessible name contains it.
      aria-label={isZh ? '關於 kata圍棋' : 'About kata圍棋'}
      aria-labelledby="about-title"
      onClick={onClose}
    >
      <div
        className="about-dialog-panel ui-panel relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="about-dialog-header ui-bar flex items-start justify-between gap-3 border-b border-[var(--ui-border)] px-4 py-4">
          <div className="min-w-0">
            <h2 id="about-title" className="text-lg font-semibold text-[var(--ui-text)]">
              kata圍棋
            </h2>
            <p className="mt-1 text-sm ui-text-muted">
              {isZh
                ? '瀏覽器上的圍棋覆盤、訓練與 KataGo 分析。'
                : 'Browser Go review, training, and KataGo analysis.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={isZh ? '關閉關於對話框' : 'Close about dialog'}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="about-dialog-body min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="about-dialog-meta rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3">
            <AboutRow label={isZh ? '版本' : 'Version'}>v{APP_INFO.version}</AboutRow>
            <AboutRow label={isZh ? '提交' : 'Commit'}>
              {APP_COMMIT_URL ? (
                <AboutLink href={APP_COMMIT_URL}>{APP_INFO.commit}</AboutLink>
              ) : (
                <span className="font-mono">{APP_INFO.commit}</span>
              )}
            </AboutRow>
            <AboutRow label={isZh ? '建置日期' : 'Build Date'}>{buildDate}</AboutRow>
            <AboutRow label={isZh ? '原始碼庫' : 'Repository'}>
              <AboutLink href={APP_REPOSITORY_URL}>Sir-Teo/web-katrain</AboutLink>
            </AboutRow>
          </div>

          {/* No separate GitHub button: it pointed at APP_REPOSITORY_URL, the same
              href as the Repository row above, which also shows the repo slug. */}
          <div className="grid grid-cols-1 gap-2">
            <AboutLink
              href={APP_ISSUE_REPORT_URL}
              className="justify-center rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold hover:bg-[var(--ui-surface-2)]"
            >
              {/* Preflight makes svg display:block, so the icon needs a flex row to
                  sit beside the label instead of stacking above it. */}
              <span className="inline-flex items-center gap-2">
                <FaBug aria-hidden="true" /> {isZh ? '回報問題' : 'Report Issue'}
              </span>
            </AboutLink>
          </div>
        </div>
      </div>
    </div>
  );
};

AboutDialog.displayName = 'AboutDialog';
