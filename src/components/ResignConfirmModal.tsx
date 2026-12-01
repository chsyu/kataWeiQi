import React from 'react';
import { FaFlag, FaTimes } from 'react-icons/fa';
import type { Player } from '../types';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { useBackGestureToClose } from '../hooks/useEscapeToClose';
import { useGameStore } from '../store/gameStore';
import { getPlayerLabel, getResignResult, getResignWinnerLabel } from '../utils/resign';
import { resolveUiLanguage } from '../utils/uiText';

interface ResignConfirmModalProps {
  player: Player;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ResignConfirmModal: React.FC<ResignConfirmModalProps> = ({
  player,
  onCancel,
  onConfirm,
}) => {
  // Capture phase on purpose: Layout's scoring-mode and focus-mode Escape
  // handlers do not check `defaultPrevented`, so a bubble listener here would
  // cancel the resign *and* drop out of scoring. That is why this does not use
  // `useEscapeToClose` -- and why the back gesture has to be asked for
  // separately, which it was not, so an Android back press left the app with
  // this dialog open instead of cancelling.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onCancel]);
  useBackGestureToClose(onCancel);

  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const playerLabel = isEn ? getPlayerLabel(player) : (player === 'black' ? '黑方' : '白方');
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>(true, {
    focusContainer: false,
    initialFocusRef: cancelButtonRef,
  });
  const winnerLabel = isEn ? getResignWinnerLabel(player) : (player === 'black' ? '白方' : '黑方');
  const result = getResignResult(player);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 mobile-safe-inset mobile-safe-area-bottom"
      onClick={onCancel}
    >
      <div
        className="ui-panel flex w-full max-w-md flex-col overflow-hidden rounded-lg border shadow-xl"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="resign-confirm-title"
        aria-describedby="resign-confirm-description"
        data-resign-confirm="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
          <h2 id="resign-confirm-title" className="text-lg font-semibold text-[var(--ui-text)]">
            {isEn ? 'Resign Game' : '確認認輸'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="ui-control grid place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={isEn ? 'Cancel resign' : '取消認輸'}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <p id="resign-confirm-description" className="text-sm leading-6 text-[var(--ui-text-muted)]">
            {isEn
              ? `${playerLabel} resigns. ${winnerLabel} wins by resignation.`
              : `${playerLabel}認輸，${winnerLabel}中盤勝。`}
          </p>
          <div className="rounded border border-[var(--ui-danger)] bg-[var(--ui-danger-soft)] px-3 py-2 text-sm font-semibold text-[var(--ui-danger)]">
            {isEn ? `Result: ${result}` : `對局結果：${result}`}
          </div>
        </div>

        <div className="ui-bar flex flex-wrap justify-end gap-2 border-t border-[var(--ui-border)] px-4 py-3">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
            autoFocus
          >
            {isEn ? 'Cancel' : '取消'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 rounded-lg border border-[var(--ui-danger)] bg-[var(--ui-danger-soft)] px-4 py-2 text-sm font-semibold text-[var(--ui-danger)] hover:bg-[var(--ui-surface-2)]"
          >
            <span className="inline-flex items-center gap-2">
              <FaFlag aria-hidden="true" />
              {isEn ? `Resign as ${playerLabel}` : `${playerLabel}認輸`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

ResignConfirmModal.displayName = 'ResignConfirmModal';
