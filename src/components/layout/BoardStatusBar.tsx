import React from 'react';
import { FaChevronLeft, FaChevronRight, FaStepBackward, FaStepForward } from 'react-icons/fa';
import type { AppLocaleId, Player } from '../../types';
import { resolveUiLanguage } from '../../utils/uiText';

type Props = {
  appLocale?: AppLocaleId;
  currentPlayer: Player;
  blackName: string;
  whiteName: string;
  capturedBlack: number;
  capturedWhite: number;
  currentMoveNumber: number;
  totalMovesInCurrentLine: number;
  canNavigateBack: boolean;
  canNavigateForward: boolean;
  onNavigateBack: () => void;
  onNavigateForward: () => void;
  onNavigateStart?: () => void;
  onNavigateEnd?: () => void;
};

const shortName = (name: string, fallback: string, isEn: boolean) => {
  const trimmed = name.trim();
  if (!trimmed) return fallback;
  // SGF／新建對局常寫入英文預設名；繁中介面改顯示黑／白方。
  if (!isEn && (trimmed === 'Black' || trimmed === 'White')) {
    return trimmed === 'Black' ? '黑方' : '白方';
  }
  return trimmed.length > 8 ? `${trimmed.slice(0, 7)}…` : trimmed;
};

/**
 * 棋盤下方唯一對局／導航列（對齊 kayago BoardControls）：黑提子｜手數導航｜白提子。
 */
export const BoardStatusBar: React.FC<Props> = ({
  appLocale,
  currentPlayer,
  blackName,
  whiteName,
  capturedBlack,
  capturedWhite,
  currentMoveNumber,
  totalMovesInCurrentLine,
  canNavigateBack,
  canNavigateForward,
  onNavigateBack,
  onNavigateForward,
  onNavigateStart,
  onNavigateEnd,
}) => {
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const blackActive = currentPlayer === 'black';
  const whiteActive = currentPlayer === 'white';

  const sideClass = (active: boolean) =>
    [
      'min-w-0 flex-1 rounded-md px-2 py-1.5',
      active ? 'bg-[var(--ui-surface-2)] ring-1 ring-[var(--ui-accent)]/40' : '',
    ].join(' ');

  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-[var(--ui-border)] bg-[var(--ui-bar)] px-2 py-1.5"
      data-board-status-bar="true"
      aria-label={isEn ? 'Game status and move navigation' : '對局狀態與手數導航'}
    >
      <div className={sideClass(blackActive)} data-board-status-side="black">
        <div className="flex items-center gap-1.5 truncate text-sm font-medium">
          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-zinc-900 ring-1 ring-white/30" aria-hidden="true" />
          <span className="truncate">{shortName(blackName, isEn ? 'Black' : '黑方', isEn)}</span>
        </div>
        <div className="truncate text-xs text-[var(--ui-text-muted)]">
          {capturedWhite} {isEn ? 'captured' : '提子'}
        </div>
      </div>

      <div className="flex items-center gap-0.5" role="group" aria-label={isEn ? 'Move navigation' : '手數導航'}>
        {onNavigateStart ? (
          <button
            type="button"
            className="grid h-10 w-9 place-items-center rounded-md text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] disabled:opacity-40"
            onClick={onNavigateStart}
            disabled={!canNavigateBack}
            title={isEn ? 'First move' : '第一手'}
            aria-label={isEn ? 'First move' : '第一手'}
          >
            <FaStepBackward size={12} />
          </button>
        ) : null}
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-md text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)] disabled:opacity-40"
          onClick={onNavigateBack}
          disabled={!canNavigateBack}
          title={isEn ? 'Previous move' : '前一手'}
          aria-label={isEn ? 'Previous move' : '前一手'}
        >
          <FaChevronLeft size={14} />
        </button>
        <div className="min-w-[4.25rem] px-1 text-center font-mono text-sm tabular-nums" aria-live="polite">
          {currentMoveNumber}/{totalMovesInCurrentLine}
        </div>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-md text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)] disabled:opacity-40"
          onClick={onNavigateForward}
          disabled={!canNavigateForward}
          title={isEn ? 'Next move' : '下一手'}
          aria-label={isEn ? 'Next move' : '下一手'}
        >
          <FaChevronRight size={14} />
        </button>
        {onNavigateEnd ? (
          <button
            type="button"
            className="grid h-10 w-9 place-items-center rounded-md text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] disabled:opacity-40"
            onClick={onNavigateEnd}
            disabled={!canNavigateForward}
            title={isEn ? 'Last move' : '最新手'}
            aria-label={isEn ? 'Last move' : '最新手'}
          >
            <FaStepForward size={12} />
          </button>
        ) : null}
      </div>

      <div className={`${sideClass(whiteActive)} text-right`} data-board-status-side="white">
        <div className="flex items-center justify-end gap-1.5 truncate text-sm font-medium">
          <span className="truncate">{shortName(whiteName, isEn ? 'White' : '白方', isEn)}</span>
          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-zinc-100 ring-1 ring-black/20" aria-hidden="true" />
        </div>
        <div className="truncate text-xs text-[var(--ui-text-muted)]">
          {capturedBlack} {isEn ? 'captured' : '提子'}
        </div>
      </div>
    </div>
  );
};
