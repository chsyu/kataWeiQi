import React, { useState } from 'react';
import {
  FaBolt,
  FaChartBar,
  FaChartLine,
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
import { ScoreWinrateGraph } from '../ScoreWinrateGraph';
import type { AnalysisControlsState } from './types';

type MobileGraphMode = 'both' | 'winrate' | 'score' | 'hidden';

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
  const [graphMode, setGraphMode] = useState<MobileGraphMode>('both');
  const ui = getUiText(appLocale).dock;
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const showNavBar = Boolean(onNavigateBack && onNavigateForward);
  const winRateText = winRate === null ? null : `${ui.blackPrefix} ${formatAnalysisWinRate(winRate)}`;
  const scoreLeadText = scoreLead === null ? null : formatAnalysisScoreLead(scoreLead);
  const pointsLostSummary = summarizePointsLost(pointsLost);
  const lastPointSummary = winRateText
    ? [
        winRateText,
        scoreLeadText,
        pointsLostSummary.tone !== 'muted' ? `(${pointsLostSummary.label})` : null,
      ].filter(Boolean).join(' · ')
    : null;

  const cycleGraphMode = () => {
    setGraphMode((prev) => {
      if (prev === 'both') return 'winrate';
      if (prev === 'winrate') return 'score';
      if (prev === 'score') return 'hidden';
      return 'both';
    });
  };

  const graphModeLabel =
    graphMode === 'both'
      ? (isEn ? 'Graph: Both' : '曲線: 雙軌')
      : graphMode === 'winrate'
        ? (isEn ? 'Graph: Win%' : '曲線: 勝率')
        : graphMode === 'score'
          ? (isEn ? 'Graph: Score' : '曲線: 目差')
          : (isEn ? 'Graph: Off' : '曲線: 隱藏');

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
      className="mobile-analysis-dock w-full shrink-0 border-t border-[var(--ui-border)] bg-[var(--ui-panel)] px-2 py-1 flex flex-col gap-1 overflow-x-hidden"
    >
      {/* KaTrain 風格手數導航列（精簡高度與間距，將更多垂直空間留給 19 路棋盤） */}
      {showNavBar && (
        <div
          className="flex items-center gap-1 min-w-0"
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
              className="min-h-8 min-w-8 shrink-0 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <FaStepBackward size={11} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateBack}
            disabled={!canNavigateBack}
            data-mobile-prev-move="true"
            className="flex-1 min-w-0 min-h-8 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] px-2 text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
          >
            <FaChevronLeft size={11} aria-hidden="true" />
            <span className="truncate">{isEn ? 'Prev' : '前一手'}</span>
          </button>
          <span className="px-1.5 text-[11px] font-mono tabular-nums text-[var(--ui-text-muted)] shrink-0">
            {isEn ? `Move ${moveNumber}` : `第 ${moveNumber} 手`}
          </span>
          <button
            type="button"
            onClick={onNavigateForward}
            disabled={!canNavigateForward}
            data-mobile-next-move="true"
            className="flex-1 min-w-0 min-h-8 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] px-2 text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
          >
            <span className="truncate">{isEn ? 'Next' : '下一手'}</span>
            <FaChevronRight size={11} aria-hidden="true" />
          </button>
          {onNavigateEnd && (
            <button
              type="button"
              onClick={onNavigateEnd}
              disabled={!canNavigateForward}
              aria-label={isEn ? 'Last move' : '跳至最新手'}
              title={isEn ? 'Last move' : '跳至最新手'}
              className="min-h-8 min-w-8 shrink-0 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <FaStepForward size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* KaTrain 風格即時勝負分析曲線（精簡高度，讓 19 路棋盤在手機直式畫面盡可能撐滿寬度） */}
      {graphMode !== 'hidden' && (
        <div
          className="relative h-16 w-full rounded-md overflow-hidden border border-[var(--ui-border)] bg-[var(--ui-surface)]"
          data-mobile-live-graph="true"
        >
          <ScoreWinrateGraph
            showScore={graphMode === 'both' || graphMode === 'score'}
            showWinrate={graphMode === 'both' || graphMode === 'winrate'}
            lastPointSummary={lastPointSummary}
          />
          <div className="pointer-events-none absolute top-1 right-1.5 z-10 inline-flex items-center gap-1 rounded bg-zinc-950/70 px-1.5 py-0.5 text-[10px] ui-text-faint tabular-nums">
            <span className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${engineDot}`} aria-hidden="true" />
            <span>{statusBadgeText}</span>
          </div>
        </div>
      )}

      {/* KaTrain 核心分析快捷列（其餘進階設定收斂至 Drawer） */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={toggleAnalysisMode}
          aria-pressed={isAnalysisMode}
          className={[
            'shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium border transition-colors touch-manipulation',
            isAnalysisMode
              ? 'bg-[var(--ui-accent)] text-white border-transparent'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          {isAnalysisMode ? <FaStop size={10} aria-hidden="true" /> : <FaPlay size={10} aria-hidden="true" />}
          <span>{isAnalysisMode ? ui.stopAnalysis : ui.startAnalysis}</span>
        </button>

        <button
          type="button"
          onClick={onAiMove}
          className="shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium bg-[var(--ui-surface-2)] text-[var(--ui-text)] border border-[var(--ui-border)] hover:bg-[var(--ui-surface)] transition-colors touch-manipulation"
        >
          <FaRobot size={11} aria-hidden="true" />
          <span>{ui.aiMove}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowHints: !analysisControls.analysisShowHints })}
          aria-pressed={analysisControls.analysisShowHints}
          className={[
            'shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowHints
              ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaBolt size={10} aria-hidden="true" />
          <span>{ui.hints}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowOwnership: !analysisControls.analysisShowOwnership })}
          aria-pressed={analysisControls.analysisShowOwnership}
          className={[
            'shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowOwnership
              ? 'bg-sky-600/20 text-sky-400 border-sky-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaMap size={10} aria-hidden="true" />
          <span>{ui.territory}</span>
        </button>

        <button
          type="button"
          onClick={() => updateControls({ analysisShowPolicy: !analysisControls.analysisShowPolicy })}
          aria-pressed={analysisControls.analysisShowPolicy}
          className={[
            'shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium border transition-colors touch-manipulation',
            analysisControls.analysisShowPolicy
              ? 'bg-violet-600/20 text-violet-400 border-violet-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaChartBar size={10} aria-hidden="true" />
          <span>{ui.policy}</span>
        </button>

        <button
          type="button"
          onClick={cycleGraphMode}
          aria-pressed={graphMode !== 'hidden'}
          data-mobile-graph-toggle="true"
          className={[
            'shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium border transition-colors touch-manipulation',
            graphMode !== 'hidden'
              ? 'bg-amber-600/20 text-amber-400 border-amber-500/40'
              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
          ].join(' ')}
        >
          <FaChartLine size={10} aria-hidden="true" />
          <span>{graphModeLabel}</span>
        </button>
      </div>

      {/* 候選變化列：點擊直接於上方棋盤預覽變化圖 */}
      <CandidatePvTiles pinnedKey={pinnedCandidateKey} onPin={onPinCandidate} />
    </section>
  );
};

MobileAnalysisDock.displayName = 'MobileAnalysisDock';
