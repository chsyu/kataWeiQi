import React from 'react';
import { useGameStore } from '../store/gameStore';
import { summarizeTenukiRow } from '../utils/tenukiValue';
import { formatMoveLabel } from './layout/ui-utils';
import { resolveUiLanguage } from '../utils/uiText';

/**
 * "Can I play elsewhere?" -- the question a player actually asks over the board.
 * The engine settles it by evaluating the same position after the side to move
 * passes, which hands the point to the opponent; the gap between the two leads
 * prices it.
 *
 * On demand rather than always-on: it costs a second full search, so it is a
 * button the reader presses, not another number that appears unbidden.
 *
 * Self-contained and store-reading, like `ScoreWinrateGraph`, because the
 * desktop dashboard and the mobile panel keep separate markup by design and
 * this control should not be written twice to sit in both.
 */
export const TenukiRow: React.FC<{ className?: string }> = ({ className }) => {
  const tenukiDescriptionId = React.useId();
  const currentNode = useGameStore((state) => state.currentNode);
  const treeVersion = useGameStore((state) => state.treeVersion);
  const tenukiAnalysis = useGameStore((state) => state.tenukiAnalysis);
  const analyzeTenuki = useGameStore((state) => state.analyzeTenuki);
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';

  // Node analysis mutates in place; treeVersion bumps whenever it changes.
  void treeVersion;

  const row = summarizeTenukiRow({
    tenuki: tenukiAnalysis?.nodeId === currentNode.id ? tenukiAnalysis : null,
    hasAnalysis: !!currentNode.analysis && Number.isFinite(currentNode.analysis.rootScoreLead),
    formatPoint: (x, y) => formatMoveLabel(x, y, currentNode.gameState.board.length),
  });

  const buttonLabel = isEn
    ? row.buttonLabel
    : row.status === 'running'
      ? '計算中…'
      : '可以脫先嗎？';
  const summaryText = isEn
    ? row.summary
    : row.disabled && row.status === 'idle'
      ? '請先分析目前局面。'
      : row.status === 'idle'
        ? '評估若此處脫先（虛手）的目數價值。'
        : row.summary;

  return (
    <div
      className={[
        'mt-2 flex items-center gap-2.5 border-t border-[var(--ui-border)] pt-2',
        className ?? '',
      ].join(' ')}
      data-analysis-tenuki="true"
      data-analysis-tenuki-status={row.status}
    >
      <button
        type="button"
        className="panel-action-button"
        onClick={() => analyzeTenuki()}
        disabled={row.disabled}
        title={row.disabledReason ?? (isEn ? 'Evaluate the position again after a pass, to price the point here' : '模擬此處虛手後重新評估局面，計算局部價值')}
        // Named by what it shows, which also carries its busy state; a fixed
        // aria-label hid "Checking..." and did not match the visible text.
        aria-describedby={tenukiDescriptionId}
      >
        {buttonLabel}
      </button>
      <div id={tenukiDescriptionId} className="min-w-0 flex-1 text-xs leading-snug ui-text-faint">{summaryText}</div>
    </div>
  );
};
