import React from 'react';
import {
  FaBolt,
  FaChartBar,
  FaMap,
  FaPlay,
  FaRobot,
  FaStop,
} from 'react-icons/fa';
import type { AppLocaleId, CandidateMove } from '../../types';
import { formatAnalysisScoreLead, formatAnalysisWinRate, summarizePointsLost } from '../../utils/analysisSummary';
import { getUiText, resolveUiLanguage } from '../../utils/uiText';
import { CandidatePvTiles } from '../CandidatePvTiles';
import type { AnalysisControlsState } from './types';

type Props = {
  appLocale?: AppLocaleId;
  open: boolean;
  isAnalysisMode: boolean;
  toggleAnalysisMode: () => void;
  onAiMove: () => void;
  analysisControls: AnalysisControlsState;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  winRate: number | null;
  scoreLead: number | null;
  pointsLost: number | null;
  rootVisits: number | null;
  engineDot: string;
  engineStatus: 'idle' | 'loading' | 'ready' | 'error';
  engineError: string | null;
  pinnedCandidateKey: string | null;
  onPinCandidate: (move: CandidateMove | null) => void;
};

/**
 * 棋盤下方分析區：勝率／目差、AI 控制列、候選建議落點。
 * 內容過多時由外層鎖定棋盤、本區捲動承載。
 */
export const AnalysisSummaryBar: React.FC<Props> = ({
  appLocale,
  open,
  isAnalysisMode,
  toggleAnalysisMode,
  onAiMove,
  analysisControls,
  updateControls,
  winRate,
  scoreLead,
  pointsLost,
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
  const pointsLostSummary = summarizePointsLost(pointsLost, resolveUiLanguage(appLocale));
  const statusBadgeText = engineError
    ? ui.engineError
    : engineStatus === 'loading'
      ? ui.loadingModel
      : rootVisits && rootVisits > 0
        ? ui.visitsCount(rootVisits)
        : isAnalysisMode
          ? ui.thinking
          : ui.idle;

  const overlayBtn = (
    pressed: boolean,
    onClick: () => void,
    icon: React.ReactNode,
    label: string,
    activeClass: string,
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={[
        'shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium border transition-colors touch-manipulation',
        pressed
          ? activeClass
          : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
      ].join(' ')}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <section
      className="border-t border-[var(--ui-border)] bg-[var(--ui-panel)] px-2.5 py-2 flex flex-col gap-2"
      aria-label={ui.sectionLabel}
      data-analysis-summary-bar="true"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-xs min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold tabular-nums shrink-0">{winRateText}</span>
            <span className="text-[var(--ui-text-muted)] tabular-nums shrink-0">{scoreLeadText}</span>
            {pointsLost != null && Number.isFinite(pointsLost) ? (
              <span className="text-[var(--ui-text-muted)] tabular-nums truncate">{pointsLostSummary.label}</span>
            ) : null}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--ui-surface-2)] px-2 py-0.5 text-[0.6875rem] text-[var(--ui-text-muted)]">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: engineDot }} aria-hidden="true" />
            {statusBadgeText}
          </span>
        </div>
        <div
          className="relative h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700"
          role="progressbar"
          aria-label={ui.blackWinRateAria}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedWinRate === null ? undefined : blackPercent}
        >
          <div className="absolute inset-y-0 left-0 bg-zinc-900" style={{ width: `${blackPercent}%` }} />
          <div className="absolute inset-y-0 right-0 bg-zinc-100" style={{ width: `${100 - blackPercent}%` }} />
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" data-analysis-controls="true">
        <button
          type="button"
          onClick={toggleAnalysisMode}
          aria-pressed={isAnalysisMode}
          className={[
            'shrink-0 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium border transition-colors touch-manipulation',
            isAnalysisMode
              ? 'bg-[var(--ui-accent)] text-white border-transparent'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          {isAnalysisMode ? <FaStop size={12} aria-hidden="true" /> : <FaPlay size={12} aria-hidden="true" />}
          <span>{isAnalysisMode ? ui.stopAnalysis : ui.startAnalysis}</span>
        </button>
        <button
          type="button"
          onClick={onAiMove}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium bg-[var(--ui-surface-2)] text-[var(--ui-text)] border border-[var(--ui-border)] touch-manipulation"
        >
          <FaRobot size={13} aria-hidden="true" />
          <span>{ui.aiMove}</span>
        </button>
        {overlayBtn(
          analysisControls.analysisShowHints,
          () => updateControls({ analysisShowHints: !analysisControls.analysisShowHints }),
          <FaBolt size={12} aria-hidden="true" />,
          ui.hints,
          'bg-emerald-600/20 text-emerald-400 border-emerald-500/40',
        )}
        {overlayBtn(
          analysisControls.analysisShowOwnership,
          () => updateControls({ analysisShowOwnership: !analysisControls.analysisShowOwnership }),
          <FaMap size={12} aria-hidden="true" />,
          ui.territory,
          'bg-sky-600/20 text-sky-400 border-sky-500/40',
        )}
        {overlayBtn(
          analysisControls.analysisShowPolicy,
          () => updateControls({ analysisShowPolicy: !analysisControls.analysisShowPolicy }),
          <FaChartBar size={12} aria-hidden="true" />,
          ui.policy,
          'bg-violet-600/20 text-violet-400 border-violet-500/40',
        )}
      </div>

      <div className="min-h-11 w-full" data-analysis-candidate-slot="true">
        {isAnalysisMode ? (
          <CandidatePvTiles pinnedKey={pinnedCandidateKey} onPin={onPinCandidate} />
        ) : (
          <p className="px-1 py-2 text-xs text-[var(--ui-text-muted)]">
            {isEn ? 'Turn on analysis to see suggested moves.' : '開啟 AI 分析後可點選建議落點。'}
          </p>
        )}
      </div>
    </section>
  );
};
