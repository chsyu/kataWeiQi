import React from 'react';
import {
  FaBolt,
  FaChartBar,
  FaChevronLeft,
  FaChevronRight,
  FaMap,
  FaPlay,
  FaRobot,
  FaStepBackward,
  FaStepForward,
  FaStop,
} from 'react-icons/fa';
import type { AppLocaleId, CandidateMove } from '../../types';
import { formatAnalysisScoreLead, formatAnalysisWinRate, summarizePointsLost } from '../../utils/analysisSummary';
import { getUiText, resolveUiLanguage } from '../../utils/uiText';
import { CandidatePvTiles } from '../CandidatePvTiles';
import type { AnalysisControlsState } from './types';

interface MobileAnalysisDockProps {
  appLocale?: AppLocaleId;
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
  /** KaTrain 風格棋盤下方手數導航（前一手 / 下一手 / 開局 / 最新手） */
  moveNumber?: number;
  canNavigateBack?: boolean;
  canNavigateForward?: boolean;
  onNavigateStart?: () => void;
  onNavigateBack?: () => void;
  onNavigateForward?: () => void;
  onNavigateEnd?: () => void;
}

/**
 * 手機版專屬「棋盤下方分析區」（結合 EasyGo 單手佈局與 KaTrain 即時分析邏輯）：
 * 1. 黑白雙色勝率條 + 目差／損目／Visits 狀態列
 * 2. 拇指熱區快捷按鈕（AI 分析開關、AI 走一步、顯示選點、顯示領地、更多設定 Drawer）
 * 3. 橫向候選變化列（點擊直接於上方棋盤預覽變化圖）
 */
export const MobileAnalysisDock: React.FC<MobileAnalysisDockProps> = ({
  appLocale,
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
  moveNumber = 0,
  canNavigateBack = false,
  canNavigateForward = false,
  onNavigateStart,
  onNavigateBack,
  onNavigateForward,
  onNavigateEnd,
}) => {
  const ui = getUiText(appLocale).dock;
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const showNavBar = Boolean(onNavigateBack && onNavigateForward);
  const clampedWinRate = winRate === null ? null : Math.max(0, Math.min(1, winRate));
  const blackPercent = clampedWinRate === null ? 50 : Math.round(clampedWinRate * 100);
  const winRateText = clampedWinRate === null
    ? `${ui.blackPrefix} --%`
    : `${ui.blackPrefix} ${formatAnalysisWinRate(clampedWinRate)}`;
  const scoreLeadText = scoreLead === null
    ? (isEn ? 'Score --' : '目差 --')
    : formatAnalysisScoreLead(scoreLead);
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

  return (
    <section
      aria-label={ui.sectionLabel}
      data-mobile-analysis-dock="true"
      className="mobile-analysis-dock w-full h-[156px] max-h-[156px] shrink-0 border-t border-[var(--ui-border)] bg-[var(--ui-panel)] px-2.5 py-1.5 flex flex-col gap-1.5 overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      {/* 手數導航列（放大字體與觸控目標，符合手機端閱讀與單手操作準則） */}
      {showNavBar && (
        <div
          className="flex shrink-0 items-center gap-1.5 min-w-0"
          role="group"
          aria-label={isEn ? 'Move navigation' : '手數導航'}
          data-mobile-move-nav="true"
        >
          {onNavigateStart && (
            <button
              type="button"
              onClick={onNavigateStart}
              disabled={!canNavigateBack}
              aria-label={isEn ? 'First move' : '回到開局'}
              title={isEn ? 'First move' : '回到開局'}
              className="min-h-9 min-w-9 shrink-0 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <FaStepBackward size={13} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateBack}
            disabled={!canNavigateBack}
            data-mobile-prev-move="true"
            className="flex-1 min-w-0 min-h-9 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] px-2.5 text-sm font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
          >
            <FaChevronLeft size={13} aria-hidden="true" />
            <span className="truncate">{isEn ? 'Prev' : '前一手'}</span>
          </button>
          <span className="px-1.5 text-sm font-mono tabular-nums text-[var(--ui-text-muted)] shrink-0">
            {isEn ? `Move ${moveNumber}` : `第 ${moveNumber} 手`}
          </span>
          <button
            type="button"
            onClick={onNavigateForward}
            disabled={!canNavigateForward}
            data-mobile-next-move="true"
            className="flex-1 min-w-0 min-h-9 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] px-2.5 text-sm font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
          >
            <span className="truncate">{isEn ? 'Next' : '下一手'}</span>
            <FaChevronRight size={13} aria-hidden="true" />
          </button>
          {onNavigateEnd && (
            <button
              type="button"
              onClick={onNavigateEnd}
              disabled={!canNavigateForward}
              aria-label={isEn ? 'Last move' : '跳至最新手'}
              title={isEn ? 'Last move' : '跳至最新手'}
              className="min-h-9 min-w-9 shrink-0 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <FaStepForward size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* 手機版精簡勝率狀態列（僅顯示目前勝率與目差，不繪製曲線以節省空間並避免棋盤重排閃爍） */}
      <div
        className="w-full shrink-0 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 py-1.5 flex flex-col gap-1.5"
        data-mobile-winrate-bar="true"
      >
        <div className="flex items-center justify-between gap-2 min-w-0 min-h-6">
          <div className="flex items-center gap-2 min-w-0 text-sm font-semibold tabular-nums text-[var(--ui-text)] whitespace-nowrap overflow-hidden">
            <span className="truncate">{winRateText}</span>
            <span className="text-[var(--ui-text-faint)]" aria-hidden="true">·</span>
            <span className="truncate text-[var(--ui-text-muted)] font-medium">{scoreLeadText}</span>
            {pointsLostSummary.tone !== 'muted' && (
              <span className="shrink-0 text-xs font-medium text-[var(--ui-text-muted)]">
                ({pointsLostSummary.label})
              </span>
            )}
          </div>
          <div className="shrink-0 inline-flex items-center gap-1.5 rounded bg-zinc-950/60 px-2 py-0.5 text-xs ui-text-faint tabular-nums whitespace-nowrap">
            <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${engineDot}`} aria-hidden="true" />
            <span>{statusBadgeText}</span>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label={isEn ? 'Black win rate' : '黑方勝率'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedWinRate === null ? undefined : blackPercent}
          className="h-2 w-full rounded-full overflow-hidden bg-zinc-200/90 border border-[var(--ui-border)] flex"
        >
          <div
            className="h-full bg-zinc-900 transition-[width] duration-200 ease-out"
            style={{ width: `${blackPercent}%` }}
          />
        </div>
      </div>

      {/* KaTrain 核心分析快捷列（其餘進階設定收斂至 Drawer） */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto no-scrollbar">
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
          className="shrink-0 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium bg-[var(--ui-surface-2)] text-[var(--ui-text)] border border-[var(--ui-border)] hover:bg-[var(--ui-surface)] transition-colors touch-manipulation"
        >
          <FaRobot size={13} aria-hidden="true" />
          <span>{ui.aiMove}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowHints: !analysisControls.analysisShowHints })}
          aria-pressed={analysisControls.analysisShowHints}
          className={[
            'shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowHints
              ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaBolt size={12} aria-hidden="true" />
          <span>{ui.hints}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowOwnership: !analysisControls.analysisShowOwnership })}
          aria-pressed={analysisControls.analysisShowOwnership}
          className={[
            'shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowOwnership
              ? 'bg-sky-600/20 text-sky-400 border-sky-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaMap size={12} aria-hidden="true" />
          <span>{ui.territory}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowPolicy: !analysisControls.analysisShowPolicy })}
          aria-pressed={analysisControls.analysisShowPolicy}
          className={[
            'shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowPolicy
              ? 'bg-violet-600/20 text-violet-400 border-violet-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaChartBar size={12} aria-hidden="true" />
          <span>{ui.policy}</span>
        </button>
      </div>

      {/* 候選變化列：僅在開啟 AI 分析模式時顯示，並鎖定容器高度為 44px（與按鈕高度精準對齊），避免落子時棋盤忽大忽小 */}
      {isAnalysisMode && (
        <div className="h-11 shrink-0 w-full flex items-center overflow-hidden" data-mobile-candidate-slot="true">
          <CandidatePvTiles pinnedKey={pinnedCandidateKey} onPin={onPinCandidate} />
        </div>
      )}
    </section>
  );
};

MobileAnalysisDock.displayName = 'MobileAnalysisDock';
