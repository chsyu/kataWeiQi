import React from 'react';
import type { AppLocaleId, CandidateMove } from '../../types';
import { formatAnalysisScoreLead, formatAnalysisWinRate } from '../../utils/analysisSummary';
import { getUiText, resolveUiLanguage } from '../../utils/uiText';
import { CandidatePvTiles } from '../CandidatePvTiles';

type Props = {
  appLocale?: AppLocaleId;
  open: boolean;
  isAnalysisMode: boolean;
  winRate: number | null;
  scoreLead: number | null;
  rootVisits: number | null;
  engineDot: string;
  engineStatus: 'idle' | 'loading' | 'ready' | 'error';
  engineError: string | null;
  pinnedCandidateKey: string | null;
  onPinCandidate: (move: CandidateMove | null) => void;
};

/**
 * 可開關的精簡分析摘要列（對齊 kayago AnalysisBar）：勝率／目差／visits／候選 PV。
 * 不含手數導航與對局按鈕（改由 BoardStatusBar／BoardActionBar 負責）。
 */
export const AnalysisSummaryBar: React.FC<Props> = ({
  appLocale,
  open,
  isAnalysisMode,
  winRate,
  scoreLead,
  rootVisits,
  engineDot,
  engineStatus,
  engineError,
  pinnedCandidateKey,
  onPinCandidate,
}) => {
  const ui = getUiText(appLocale).dock;
  const isEn = resolveUiLanguage(appLocale) === 'en';
  if (!open) return null;

  const clampedWinRate = winRate === null ? null : Math.max(0, Math.min(1, winRate));
  const blackPercent = clampedWinRate === null ? 50 : Math.round(clampedWinRate * 100);
  const winRateText =
    clampedWinRate === null ? `${ui.blackPrefix} --%` : `${ui.blackPrefix} ${formatAnalysisWinRate(clampedWinRate)}`;
  const scoreLeadText = scoreLead === null ? (isEn ? 'Score --' : '目差 --') : formatAnalysisScoreLead(scoreLead);
  const statusBadgeText = engineError
    ? ui.engineError
    : engineStatus === 'loading'
      ? ui.loadingModel
      : rootVisits && rootVisits > 0
        ? ui.visitsCount(rootVisits)
        : isAnalysisMode
          ? ui.thinking
          : ui.idle;

  return (
    <section
      className="border-t border-[var(--ui-border)] bg-[var(--ui-bar)] px-3 py-2"
      aria-label={ui.sectionLabel}
      data-analysis-summary-bar="true"
    >
      <div className="flex items-center gap-2 text-xs">
        <div
          className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700"
          role="img"
          aria-label={ui.blackWinRateAria}
        >
          <div className="absolute inset-y-0 left-0 bg-zinc-900" style={{ width: `${blackPercent}%` }} />
          <div className="absolute inset-y-0 right-0 bg-zinc-100" style={{ width: `${100 - blackPercent}%` }} />
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{winRateText}</span>
        <span className="shrink-0 text-[var(--ui-text-muted)] tabular-nums">{scoreLeadText}</span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--ui-surface-2)] px-2 py-0.5 text-[0.6875rem] text-[var(--ui-text-muted)]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: engineDot }} aria-hidden="true" />
          {statusBadgeText}
        </span>
      </div>
      {isAnalysisMode ? (
        <div className="mt-2">
          <CandidatePvTiles pinnedKey={pinnedCandidateKey} onPin={onPinCandidate} />
        </div>
      ) : null}
    </section>
  );
};
