import React from 'react';
import {
  FaRedoAlt,
  FaFileAlt,
  FaTrash,
  FaInfoCircle,
  FaSitemap,
  FaCircle,
  FaLayerGroup,
  FaThLarge,
  FaMap,
  FaCopy,
} from 'react-icons/fa';
import type { AnalysisControlsState } from './layout/types';
import type { AnalysisExperience } from '../types';
import { EngineStatusBadge } from './layout/ui';
import { useGameStore } from '../store/gameStore';
import { TenukiRow } from './TenukiRow';
import { AnalysisModelNotice } from './AnalysisModelNotice';
import { evalColorToCss, getKaTrainEvalColors } from '../utils/katrainTheme';
import { DEFAULT_EVAL_THRESHOLDS } from '../utils/nodeAnalysis';
import {
  ANALYSIS_VISIT_PRESETS,
  clampAnalysisVisits,
  mergeVisitPresets,
  visitPresetLabel,
} from '../utils/visitPresets';
import { NO_VALUE, formatAnalysisScoreLead, summarizePointsLost, pointsLostExplanation } from '../utils/analysisSummary';
import { getCurrentNodeBestMoveSummary } from '../utils/bestMoveSummary';
import { isAnswerHidden } from '../utils/mistakeDrill';
import { getNextMoveQuality, getPlayedMoveQuality } from '../utils/playedMoveQuality';
import { setTimedNotification } from '../utils/timedNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { formatEngineErrorReport } from '../utils/engineDiagnostics';
import { getEngineStatusSummary } from '../utils/engineStatusSummary';
import { getCurrentLineNodes } from '../utils/branchNavigation';
import {
  isReportReadyAnalysis,
  summarizeAnalysisCoverage,
  type AnalysisCoverageSummary,
} from '../utils/analysisCoverage';
import { getFastMctsPanelButtonState } from '../utils/fastReviewButtonState';
import { resolveUiLanguage } from '../utils/uiText';

interface AnalysisPanelProps {
  analysisControls: AnalysisControlsState;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  statusText: string;
  engineDot: string;
  engineMeta: string;
  engineMetaTitle?: string;
  engineStatus: 'idle' | 'loading' | 'ready' | 'error';
  engineError: string | null;
  engineBackend: string | null;
  engineModelLabel: string | null;
  requestedBackend: string;
  modelUrl: string;
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  gameAnalysisDone: number;
  gameAnalysisTotal: number;
  startQuickGameAnalysis: () => void;
  startFastGameAnalysis: (opts?: { moveRange?: [number, number] | null }) => void;
  stopGameAnalysis: () => void;
  clearAnalysisCache: () => void;
  analysisCacheSize: number;
  onOpenGameAnalysis: () => void;
  onOpenGameReport: () => void;
  /** 展開／收合右側走法解釋區塊。 */
  onToggleMoveExplain?: () => void;
  moveExplainOpen?: boolean;
  onChooseModel?: () => void;
  currentMoveNumber: number;
  winRate: number | null;
  scoreLead: number | null;
  pointsLost: number | null;
  compact?: boolean;
  /** Test/embedding override; the application normally uses the persisted setting. */
  analysisExperienceOverride?: AnalysisExperience;
}

type AnalysisOverlayControl = keyof AnalysisControlsState;
type QualityLegendItem = { label: string; range: string; color: string };
type AnalysisStatsActionsProps = {
  onOpenGameAnalysis: () => void;
  onOpenGameReport: () => void;
};
type AnalysisCoverageReadoutProps = {
  summary: AnalysisCoverageSummary;
  className: string;
  labelClassName?: string;
};

const ANALYSIS_OVERLAY_NAMES: Record<AnalysisOverlayControl, string> = {
  analysisShowChildren: 'child move markers',
  analysisShowEval: 'move evaluation dots',
  analysisShowHints: 'top move hints',
  analysisShowPolicy: 'move heatmap',
  analysisShowOwnership: 'territory ownership',
  analysisShowSwing: 'territory swing',
};

function pointsSummaryClass(tone: ReturnType<typeof summarizePointsLost>['tone']): string {
  if (tone === 'success') return 'text-[var(--ui-success)]';
  if (tone === 'warning') return 'text-[var(--ui-warning)]';
  if (tone === 'danger') return 'text-[var(--ui-danger)]';
  return 'text-[var(--ui-text-muted)]';
}

export const AnalysisQualityLegend: React.FC<{ items: QualityLegendItem[] }> = ({ items }) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  return (
    <div
      id="analysis-quality-legend"
      className="border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-1.5 text-[0.6875rem]"
      data-analysis-quality-legend="true"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="font-semibold text-[var(--ui-text)]">{isEn ? 'Move quality' : '著手評價'}</div>
        <div className="ui-text-faint">{isEn ? 'Points lost' : '損目'}</div>
      </div>
    <p className="mb-1 ui-text-faint">{pointsLostExplanation(isEn ? 'en' : 'zh-TW')}</p>
    <div className="grid grid-cols-2 gap-x-2 gap-y-1">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 flex-none rounded-full border border-black/30"
            style={{ background: item.color }}
            aria-hidden="true"
          />
          <span className="truncate text-[var(--ui-text-muted)]">{item.label}</span>
          <span className="ml-auto font-mono text-[var(--ui-text)]">{item.range}</span>
        </div>
      ))}
    </div>
    <div className="mt-1.5 border-t border-[var(--ui-border)] pt-1.5" data-analysis-overlay-legend="true">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="font-semibold text-[var(--ui-text)]">{isEn ? 'Overlays' : '棋盤疊層'}</div>
        <div className="ui-text-faint">{isEn ? 'Board colors' : '棋盤標示'}</div>
      </div>
      <div className="grid grid-cols-3 gap-x-2 gap-y-1">
        <div className="min-w-0" data-analysis-overlay-legend-item="top-moves">
          <span className="mb-1 flex h-5 w-full items-center justify-center rounded border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] font-mono text-[0.625rem] text-[var(--ui-accent)]">
            1
          </span>
          <span className="block truncate text-[var(--ui-text-muted)]">{isEn ? 'Top moves' : '推薦選點'}</span>
          <span className="block truncate font-mono text-[var(--ui-text)]">{isEn ? 'Best lines' : '最佳變化'}</span>
        </div>
        <div className="min-w-0" data-analysis-overlay-legend-item="policy">
          <span
            className="mb-1 block h-5 w-full rounded border border-[var(--ui-border)]"
            style={{ background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.18), rgba(16, 185, 129, 0.85))' }}
            aria-hidden="true"
          />
          <span className="block truncate text-[var(--ui-text-muted)]">{isEn ? 'Move prob.' : '策略機率'}</span>
          <span className="block truncate font-mono text-[var(--ui-text)]">{isEn ? 'Likely moves' : '候選熱圖'}</span>
        </div>
        <div className="min-w-0" data-analysis-overlay-legend-item="territory">
          <span className="mb-1 grid h-5 w-full grid-cols-2 overflow-hidden rounded border border-[var(--ui-border)]" aria-hidden="true">
            <span className="bg-black/60" />
            <span className="bg-white/70" />
          </span>
          <span className="block truncate text-[var(--ui-text-muted)]">{isEn ? 'Territory' : '領地歸屬'}</span>
          <span className="block truncate font-mono text-[var(--ui-text)]">{isEn ? 'Owner' : '黑白實地'}</span>
        </div>
      </div>
    </div>
  </div>
  );
};

export const AnalysisStatsActions: React.FC<AnalysisStatsActionsProps> = ({
  onOpenGameAnalysis,
  onOpenGameReport,
}) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  // Cache size is surfaced by the clear-cache control elsewhere in the panel,
  // so this row only carries the Report / Analyze actions.
  return (
    <div
      className="col-span-full flex flex-wrap items-center gap-2 border-t border-[var(--ui-border)] pt-2.5"
      data-analysis-stats-actions="true"
    >
      <button
        type="button"
        className="panel-action-button"
        onClick={onOpenGameReport}
        title={isEn ? 'Open game report' : '開啟對局報告'}
        aria-label="Open game report"
      >
        <FaFileAlt size={14} aria-hidden="true" />
        <span>{isEn ? 'Report' : '對局報告'}</span>
      </button>
      <button
        type="button"
        className="panel-action-button"
        onClick={onOpenGameAnalysis}
        title={isEn ? 'Open analysis options' : '開啟整局分析設定'}
        aria-label="Analyze, open analysis options"
      >
        <FaRedoAlt size={14} aria-hidden="true" />
        <span>{isEn ? 'Analyze' : '整局分析'}</span>
      </button>
    </div>
  );
};

function analysisCoverageValueClass(tone: AnalysisCoverageSummary['tone']): string {
  if (tone === 'complete') return 'text-[var(--ui-success)]';
  if (tone === 'partial') return 'text-[var(--ui-warning)]';
  return 'text-[var(--ui-text-muted)]';
}

export const AnalysisCoverageReadout: React.FC<AnalysisCoverageReadoutProps> = ({
  summary,
  className,
  labelClassName = 'ui-text-faint',
}) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  return (
    <div
      className={className}
      title={summary.title}
      data-analysis-coverage="true"
      data-analysis-coverage-tone={summary.tone}
      aria-label={`${summary.stateLabel}: ${summary.valueLabel} analyzed positions`}
    >
      <div className={labelClassName}>{isEn ? 'Analyzed' : '已分析手數'}</div>
      <div className={['font-mono text-base', analysisCoverageValueClass(summary.tone)].join(' ')}>
        {summary.valueLabel}
      </div>
      <div className="mt-0.5 text-sm font-semibold leading-tight tracking-wide ui-text-faint">
        {summary.stateLabel}
      </div>
    </div>
  );
};

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({
  analysisControls,
  updateControls,
  statusText,
  engineDot,
  engineMeta,
  engineMetaTitle,
  engineStatus,
  engineError,
  engineBackend,
  engineModelLabel,
  requestedBackend,
  modelUrl,
  isGameAnalysisRunning,
  gameAnalysisType,
  gameAnalysisDone,
  gameAnalysisTotal,
  startQuickGameAnalysis,
  startFastGameAnalysis,
  stopGameAnalysis,
  clearAnalysisCache,
  analysisCacheSize,
  onOpenGameAnalysis,
  onOpenGameReport,
  onToggleMoveExplain,
  moveExplainOpen = false,
  onChooseModel,
  currentMoveNumber,
  winRate,
  scoreLead,
  pointsLost,
  compact = false,
  analysisExperienceOverride,
}) => {
  const trainerTheme = useGameStore((state) => state.settings.trainerTheme);
  const trainerEvalThresholds = useGameStore((state) => state.settings.trainerEvalThresholds);
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const uiLang = resolveUiLanguage(appLocale);
  const isEn = uiLang === 'en';
  const katagoVisits = useGameStore((state) => state.settings.katagoVisits);
  const analysisExperience = useGameStore((state) => state.settings.analysisExperience);
  const isAnalysisMode = useGameStore((state) => state.isAnalysisMode);
  const currentNode = useGameStore((state) => state.currentNode);
  const treeVersion = useGameStore((state) => state.treeVersion);
  const activeBranchChildIds = useGameStore((state) => state.activeBranchChildIds);
  const updateSettings = useGameStore((state) => state.updateSettings);
  const [legendOpen, setLegendOpen] = React.useState(false);
  const [engineErrorCopied, setEngineErrorCopied] = React.useState(false);
  const [engineDetailsOpen, setEngineDetailsOpen] = React.useState(false);
  const isPro = (analysisExperienceOverride ?? analysisExperience) === 'pro';
  const engineSummary = React.useMemo(() => getEngineStatusSummary({
    status: engineStatus,
    error: engineError,
    requestedBackend,
    activeBackend: engineBackend,
    modelLabel: engineModelLabel,
    modelUrl,
    lang: uiLang,
  }), [engineBackend, engineError, engineModelLabel, engineStatus, modelUrl, requestedBackend, uiLang]);
  const activeBackend = engineBackend ?? requestedBackend;
  const qualityLegendItems = React.useMemo(() => {
    const colors = getKaTrainEvalColors(trainerTheme);
    const thresholds = trainerEvalThresholds.length > 0
      ? trainerEvalThresholds
      : DEFAULT_EVAL_THRESHOLDS;
    const ranges = [
      `${thresholds[0]}+`,
      `${thresholds[1]}-${thresholds[0]}`,
      `${thresholds[2]}-${thresholds[1]}`,
      `${thresholds[3]}-${thresholds[2]}`,
      `${thresholds[4]}-${thresholds[3]}`,
      `0-${thresholds[4]}`,
    ];
    const labels = isEn
      ? ['Blunder', 'Mistake', 'Inaccuracy', 'Slight loss', 'Good', 'Best']
      : ['大惡手', '惡手', '緩手', '微損', '好手', '最佳'];
    return labels.map((label, index) => ({
      label,
      range: isEn ? `${ranges[index]} pt` : `${ranges[index]} 目`,
      color: evalColorToCss(colors[index] ?? colors[colors.length - 1]!),
    }));
  }, [isEn, trainerEvalThresholds, trainerTheme]);
  const liveVisits = React.useMemo(() => clampAnalysisVisits(katagoVisits), [katagoVisits]);
  const liveVisitPresets = React.useMemo(
    () => mergeVisitPresets(ANALYSIS_VISIT_PRESETS, liveVisits),
    [liveVisits]
  );
  const scoreLeadLabel = formatAnalysisScoreLead(scoreLead);
  const pointsSummary = summarizePointsLost(pointsLost, uiLang);
  const currentLineNodes = getCurrentLineNodes(currentNode, activeBranchChildIds);
  const analysisCoverage = summarizeAnalysisCoverage(currentLineNodes, { lang: uiLang });
  const reportReadyCoverage = summarizeAnalysisCoverage(currentLineNodes, {
    isAnalyzed: (node) => isReportReadyAnalysis(node.analysis),
    lang: uiLang,
  });
  const fastMctsButton = getFastMctsPanelButtonState({
    isGameAnalysisRunning,
    gameAnalysisType,
    gameAnalysisDone,
    gameAnalysisTotal,
    analysisCoverage: reportReadyCoverage,
    lang: uiLang,
  });
  React.useEffect(() => {
    setEngineErrorCopied(false);
  }, [engineError]);
  const drillHidesAnswer = useGameStore((state) => isAnswerHidden(state, state.currentNode.id));
  const bestMoveSummary = React.useMemo(() => {
    // Node analysis mutates in place; treeVersion bumps whenever it changes.
    void treeVersion;
    // A drill asking about this position is asking for this exact move.
    if (drillHidesAnswer) return null;
    return getCurrentNodeBestMoveSummary(currentNode, uiLang);
  }, [currentNode, drillHidesAnswer, treeVersion, uiLang]);
  const playedMoveQuality = React.useMemo(
    () => getPlayedMoveQuality(currentNode, pointsLost, uiLang),
    [currentNode, pointsLost, uiLang]
  );
  const nextMoveQuality = React.useMemo(
    () => getNextMoveQuality(currentNode, activeBranchChildIds, uiLang),
    [activeBranchChildIds, currentNode, uiLang]
  );
  const applyLiveVisits = React.useCallback((visits: number) => {
    const nextVisits = clampAnalysisVisits(visits);
    if (nextVisits === liveVisits) return;

    updateSettings({ katagoVisits: nextVisits });
    setTimedNotification(`Live analysis depth: ${nextVisits} visits`, 'info');
    if (isAnalysisMode) {
      window.setTimeout(() => {
        void useGameStore.getState().runAnalysis({ force: true, visits: nextVisits });
      }, 0);
    }
  }, [isAnalysisMode, liveVisits, updateSettings]);
  const copyEngineError = React.useCallback(async () => {
    if (!engineError) return;
    const ok = await copyTextToClipboard(formatEngineErrorReport({
      status: engineStatus,
      requestedBackend,
      activeBackend,
      modelLabel: engineModelLabel,
      modelUrl,
      error: engineError,
    }));
    setEngineErrorCopied(ok);
    setTimedNotification(ok ? 'Copied engine error details.' : 'Could not copy engine error details.', ok ? 'success' : 'error');
  }, [activeBackend, engineError, engineModelLabel, engineStatus, modelUrl, requestedBackend]);
  const overlayToggle = (
    control: AnalysisOverlayControl,
    label: string,
    icon: React.ReactNode,
    disabled = false
  ) => {
    const overlayName = ANALYSIS_OVERLAY_NAMES[control];
    const overlayActionLabel = analysisControls[control] ? `Hide ${overlayName}` : `Show ${overlayName}`;
    const topMovesHiddenByPolicy = control === 'analysisShowHints' && disabled;
    const overlayTitle = topMovesHiddenByPolicy
      ? 'Move heatmap is showing; top move hints are hidden'
      : overlayActionLabel;

    // No aria-label: the accessible name is the visible chip text, so voice
    // control can act on the word the user reads, and aria-pressed carries the
    // on/off state on its own.
    return (
      <button
        type="button"
        className={[
          'panel-action-button',
          analysisControls[control] ? 'active' : '',
        ].join(' ')}
        onClick={() => updateControls({ [control]: !analysisControls[control] })}
        aria-pressed={analysisControls[control]}
        disabled={disabled}
        title={overlayTitle}
      >
        {icon}
        <span>{label}</span>
      </button>
    );
  };
  const overlayIconSize = compact ? 14 : 11;
  const overlayToggleButtons = (
    <>
      {overlayToggle('analysisShowChildren', isEn ? 'Children' : '分支', <FaSitemap size={overlayIconSize} aria-hidden="true" />)}
      {overlayToggle('analysisShowEval', isEn ? 'Dots' : '評價點', <FaCircle size={compact ? 12 : 9} aria-hidden="true" />)}
      {overlayToggle(
        'analysisShowHints',
        isEn ? 'Top moves' : '推薦選點',
        <FaLayerGroup size={overlayIconSize} aria-hidden="true" />,
        analysisControls.analysisShowPolicy
      )}
      {overlayToggle('analysisShowPolicy', isEn ? 'Heatmap' : '策略熱圖', <FaThLarge size={overlayIconSize} aria-hidden="true" />)}
      {overlayToggle('analysisShowOwnership', isEn ? 'Territory' : '領地', <FaMap size={overlayIconSize} aria-hidden="true" />)}
    </>
  );
  const overlayToggles = (
    <div className="flex flex-wrap items-center gap-1.5" data-analysis-overlay-controls="true">
      {overlayToggleButtons}
    </div>
  );
  const cachedAnalysisCountLabel = `${analysisCacheSize} cached ${analysisCacheSize === 1 ? 'analysis' : 'analyses'}`;
  const analysisCacheTitle = analysisCacheSize > 0
    ? isGameAnalysisRunning
      ? 'Stop analysis before clearing cache'
      : `Clear ${cachedAnalysisCountLabel}`
    : 'No cached analysis to clear';
  const analysisCacheLabel = analysisCacheSize > 0
    ? isGameAnalysisRunning
      ? 'Analysis cache unavailable while game analysis is running'
      : `Clear ${cachedAnalysisCountLabel}`
    : 'No cached analysis to clear';
  const analysisCacheControl = (
    <button
      type="button"
      className="panel-action-button"
      onClick={clearAnalysisCache}
      disabled={analysisCacheSize === 0 || isGameAnalysisRunning}
      title={analysisCacheTitle}
      aria-label={analysisCacheLabel}
    >
      <FaTrash size={compact ? 14 : 11} aria-hidden="true" />
      <span className="tabular-nums">{analysisCacheSize > 0 ? analysisCacheSize : NO_VALUE}</span>
    </button>
  );
  const legendButton = (
    <button
      type="button"
      className={['panel-icon-button', legendOpen ? 'active' : ''].join(' ')}
      onClick={() => setLegendOpen((prev) => !prev)}
      title={legendOpen ? 'Hide analysis legend' : 'Show analysis legend'}
      aria-label={legendOpen ? 'Hide analysis legend' : 'Show analysis legend'}
      aria-expanded={legendOpen}
      aria-controls={legendOpen ? 'analysis-quality-legend' : undefined}
    >
      <FaInfoCircle size={compact ? 16 : 12} aria-hidden="true" />
    </button>
  );
  const qualityLegend = legendOpen ? <AnalysisQualityLegend items={qualityLegendItems} /> : null;
  const readoutLabelClass = compact ? 'text-sm ui-text-faint' : 'text-xs ui-text-faint';
  const readoutValueClass = compact ? 'font-mono text-base' : 'font-mono text-sm';
  const readoutMetaClass = compact
    ? 'mt-0.5 truncate text-sm font-semibold tracking-wide ui-text-faint'
    : 'mt-0.5 truncate text-xs font-semibold tracking-wide ui-text-faint';
  // Report / Analyze / cache live in the toolbar on desktop; only the compact
  // (toolbar-less) layout needs these inline actions, so skip them otherwise to
  // avoid duplicating the same controls within a single view.
  const statsActions = compact ? (
    <AnalysisStatsActions
      onOpenGameAnalysis={onOpenGameAnalysis}
      onOpenGameReport={onOpenGameReport}
    />
  ) : null;
  const readoutGridStyle: React.CSSProperties = {
    gridTemplateColumns: compact
      ? 'repeat(auto-fit, minmax(5.5rem, 1fr))'
      : 'repeat(auto-fit, minmax(4.75rem, 1fr))',
  };
  const renderBestMoveReadout = (className: string, labelClassName = readoutLabelClass) =>
    bestMoveSummary ? (
      <div
        className={className}
        title={bestMoveSummary.title}
        data-analysis-panel-best-move="true"
      >
        <div className={labelClassName}>{isEn ? 'Best' : '最佳'}</div>
        <div className={['truncate text-[var(--ui-accent)]', readoutValueClass].join(' ')}>
          {bestMoveSummary.moveLabel}
        </div>
        <div className={readoutMetaClass}>
          {isPro ? bestMoveSummary.detailLabel : (isEn ? "Engine's pick" : '引擎首選')}
        </div>
      </div>
    ) : null;
  const renderMoveQualityReadout = (className: string, labelClassName = readoutLabelClass) => {
    const displayedMoveQuality = playedMoveQuality ?? nextMoveQuality;
    const qualityKind = playedMoveQuality ? 'played' : nextMoveQuality ? 'next' : 'quality';
    const toneClass = pointsSummaryClass(displayedMoveQuality?.tone ?? pointsSummary.tone);
    if (displayedMoveQuality) {
      return (
        <div
          className={className}
          title={
            qualityKind === 'next'
              ? (isEn ? `Next move: ${displayedMoveQuality.title}` : `下一手：${displayedMoveQuality.title}`)
              : displayedMoveQuality.title
          }
          data-analysis-move-quality={qualityKind}
          data-analysis-played-move={qualityKind === 'played' ? 'true' : undefined}
          data-analysis-next-move={qualityKind === 'next' ? 'true' : undefined}
        >
          <div className={labelClassName}>
            {qualityKind === 'next' ? (isEn ? 'Next' : '下一手') : (isEn ? 'Played' : '實戰')}
          </div>
          <div className={['truncate', readoutValueClass, toneClass].join(' ')}>
            {displayedMoveQuality.playerLabel} {displayedMoveQuality.moveLabel}
          </div>
          {/* Value first: this line truncates in a quarter-width phone column,
              and "UNRANKED…" hid the points-lost figure the reader came for. */}
          <div className={readoutMetaClass}>
            {[displayedMoveQuality.valueLabel, displayedMoveQuality.rankLabel].filter((part) => part !== '-').join(' · ')}
          </div>
        </div>
      );
    }

    return (
      <div className={className} title={isEn ? 'Move quality' : '著手評價'}>
        <div className={labelClassName}>{isEn ? 'Quality' : '評價'}</div>
        <div className={[readoutValueClass, toneClass].join(' ')}>
          {pointsSummary.label}
        </div>
      </div>
    );
  };
  /**
   * "Can I play elsewhere?" -- the question a player actually asks over the
   * board. The engine settles it by evaluating the same position after the side
   * to move passes, which hands the point to the opponent; the gap prices it.
   *
   * On demand rather than always-on: it costs a second full search, so it is a
   * button the reader presses, not another number that appears unbidden.
   */
  const renderMoveReadout = (className: string, labelClassName = readoutLabelClass) => (
    <div className={className}>
      <div className={labelClassName}>{isEn ? 'Move' : '手數'}</div>
      <div className={[readoutValueClass, 'text-[var(--ui-text)]'].join(' ')}>{currentMoveNumber}</div>
    </div>
  );
  const liveVisitPresetControls = (
    <div
      className={[
        !compact || engineDetailsOpen || engineSummary.isFallback || !!engineError
          ? 'mt-2 border-t border-[var(--ui-border)] pt-2'
          : '',
      ].join(' ')}
      data-analysis-live-visit-presets="true"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className={[compact ? 'text-sm' : 'text-xs', 'font-semibold tracking-wide ui-text-faint'].join(' ')}>
          {isEn ? 'Analysis depth' : '分析深度'}
        </div>
      </div>
      <div className={['grid gap-1.5', compact ? 'grid-cols-4' : 'grid-cols-2'].join(' ')}>
        {liveVisitPresets.map((preset) => {
          const active = liveVisits === preset;
          return (
            <button
              key={preset}
              type="button"
              className={[
                compact ? 'min-h-12 px-2 py-1.5' : 'min-h-11 px-2 py-1',
                'rounded-md border text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
                active
                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]'
                  : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
              ].join(' ')}
              onClick={() => applyLiveVisits(preset)}
              disabled={isGameAnalysisRunning}
              aria-pressed={active}
              title={
                isGameAnalysisRunning
                  ? (isEn ? 'Stop game analysis before changing live visits' : '請先停止整局分析再調整深度')
                  : (isEn ? `Set live analysis to ${preset} visits` : `將即時分析設為 ${preset} 次計算`)
              }
            >
              <span className={['block font-mono', compact ? 'text-sm' : 'text-xs'].join(' ')}>{preset}</span>
              <span className={['block font-semibold tracking-wide', compact ? 'text-sm' : 'text-xs'].join(' ')}>
                {visitPresetLabel(preset, undefined, uiLang)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-0 analysis-panel-compact">
      <div className="panel-section-header">
        <EngineStatusBadge
          label={engineMeta}
          title={engineMetaTitle}
          dotClass={engineDot}
          tone={engineSummary.tone}
          variant="inline"
          showErrorTag={!!engineError}
          maxWidthClassName="max-w-[180px]"
        />
        {compact && isPro ? (
          <button
            type="button"
            className={['panel-icon-button ml-auto', engineDetailsOpen ? 'active' : ''].join(' ')}
            onClick={() => setEngineDetailsOpen((open) => !open)}
            title={engineDetailsOpen ? 'Hide engine details' : 'Show engine details'}
            aria-label={engineDetailsOpen ? 'Hide engine details' : 'Show engine details'}
            aria-expanded={engineDetailsOpen}
            aria-controls={!compact || engineDetailsOpen ? 'analysis-engine-details' : undefined}
          >
            <FaInfoCircle size={12} aria-hidden="true" />
          </button>
        ) : (
          // Activity, not engine state — only rendered when something is
          // happening, so the row never reads "Ready" twice.
          // One muted line: at body size a long toast message ("Loaded
          // "<title>"") wrapped to three lines of large type beside the badge.
          statusText && (
            <span
              className="ml-auto min-w-0 truncate text-xs ui-text-faint"
              title={statusText}
            >
              {statusText}
            </span>
          )
        )}
      </div>
      {isGameAnalysisRunning && gameAnalysisTotal > 0 && (
        <div className="panel-section-content border-b border-[var(--ui-border)]">
          <div className="h-2 rounded bg-[var(--ui-surface-2)] overflow-hidden">
            <div
              className="h-full bg-[var(--ui-accent)] opacity-70"
              style={{ width: `${Math.min(100, Math.round((gameAnalysisDone / gameAnalysisTotal) * 100))}%` }}
            />
          </div>
          <div className="mt-1 text-[0.6875rem] ui-text-faint">
            {gameAnalysisDone}/{gameAnalysisTotal} analyzed
          </div>
        </div>
      )}
      <div className="panel-section-content border-b border-[var(--ui-border)]">
        <AnalysisModelNotice modelUrl={modelUrl} modelName={engineModelLabel} onChooseModel={onChooseModel} />
        {isPro && (!compact || engineDetailsOpen) && (
          <div id="analysis-engine-details" data-analysis-engine-details="true">
            {/* State and backend are the badge above (its label is exactly
                "state · backend"), so this grid only carries what the badge omits. */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[0.6875rem]">
              <div>
                <div className="ui-text-faint">Model</div>
                <div className="text-[var(--ui-text)] truncate" title={engineModelLabel ?? modelUrl}>
                  {engineModelLabel ?? 'Not loaded'}
                </div>
              </div>
              <div>
                <div className="ui-text-faint">Source</div>
                <div className="text-[var(--ui-text)]">{engineSummary.modelSource}</div>
              </div>
            </div>
            {engineSummary.reasonLabel && (
              <div className="mt-2 text-[0.6875rem] ui-text-faint" data-engine-reason="true">
                {engineSummary.reasonLabel}
              </div>
            )}
          </div>
        )}
        {engineSummary.isFallback && (
          <div className={[compact && !engineDetailsOpen ? '' : 'mt-2', 'text-[0.6875rem] text-[var(--ui-warning)]'].join(' ')}>
            Requested {engineSummary.requestedBackendLabel}, running {engineSummary.activeBackendLabel}.
          </div>
        )}
        {engineError && (
          <div className="mt-2 rounded border border-[var(--ui-danger)] bg-[var(--ui-danger-soft)] p-2 text-[0.6875rem] text-[var(--ui-danger)]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 break-words">{engineError}</div>
              <button
                type="button"
                className="panel-icon-button ui-danger-soft shrink-0"
                onClick={() => void copyEngineError()}
                title="Copy engine error details"
                aria-label="Copy engine error details"
              >
                <FaCopy aria-hidden="true" />
              </button>
            </div>
            {engineErrorCopied && (
              <div className="mt-1 font-semibold text-[var(--ui-danger)]">Copied</div>
            )}
          </div>
        )}
        {isPro && liveVisitPresetControls}
      </div>
      {!compact && (
        <div className="panel-toolbar">
          <button type="button"
            className={[
              'panel-action-button',
              isGameAnalysisRunning && gameAnalysisType === 'quick' ? 'danger active' : '',
            ].join(' ')}
            onClick={() => {
              if (isGameAnalysisRunning && gameAnalysisType === 'quick') stopGameAnalysis();
              else startQuickGameAnalysis();
            }}
            title={
              isGameAnalysisRunning && gameAnalysisType === 'quick'
                ? 'Stop quick graph analysis'
                : 'Run a quick policy graph pass'
            }
            aria-label={
              isGameAnalysisRunning && gameAnalysisType === 'quick'
                ? 'Stop quick graph analysis'
                : 'Run quick graph analysis'
            }
          >
            {isGameAnalysisRunning && gameAnalysisType === 'quick'
              ? `Stop quick (${gameAnalysisDone}/${gameAnalysisTotal})`
              : 'Quick graph'}
          </button>
          <button type="button"
            className={[
              'panel-action-button',
              fastMctsButton.state === 'running' ? 'danger active' : '',
              fastMctsButton.state === 'complete' ? 'active' : '',
            ].join(' ')}
            onClick={() => {
              if (fastMctsButton.state === 'running') stopGameAnalysis();
              else startFastGameAnalysis();
            }}
            disabled={fastMctsButton.disabled}
            title={fastMctsButton.title}
            aria-label={fastMctsButton.ariaLabel}
            data-analysis-panel-fast-review-state={fastMctsButton.state}
          >
            {fastMctsButton.label}
          </button>
          <button type="button"
            className="panel-action-button danger"
            onClick={stopGameAnalysis}
            disabled={!isGameAnalysisRunning}
            title={isEn ? 'Stop game analysis' : '停止整局分析'}
            aria-label={isEn ? 'Stop game analysis' : '停止整局分析'}
          >
            {isEn ? 'Stop' : '停止'}
          </button>
          {analysisCacheControl}
          {overlayToggles}
          <div className="ml-auto flex items-center gap-2 text-xs">
            {legendButton}
            <button type="button"
              className="panel-icon-button"
              onClick={onOpenGameAnalysis}
              title={isEn ? 'Re-analyze…' : '重新分析…'}
              aria-label={isEn ? 'Re-analyze, open analysis options' : '重新分析，開啟分析選項'}
            >
              <FaRedoAlt size={12} />
            </button>
            <button type="button"
              className="panel-icon-button"
              onClick={onOpenGameReport}
              title={isEn ? 'Game report…' : '對局報告…'}
              aria-label={isEn ? 'Open game report' : '開啟對局報告'}
            >
              <FaFileAlt size={12} />
            </button>
          </div>
        </div>
      )}
      {!compact && qualityLegend}

      <div className="panel-section-content">
        {compact ? (
          <div className="space-y-1.5">
            {/* Five toggles and the cache/legend pair, on a fixed three-column
                matrix. Wrapped by natural width they rearranged with the phone:
                3+2 at 390px, 4+1 at 430 — Heatmap and Territory swapping rows
                between one handset and the next — and 3+2+1 at 320, where the
                third row cost a band of the panel. Fixed columns hold every
                control in one place and fit 320px in two rows. */}
            <div className="analysis-overlay-grid" data-analysis-overlay-controls="true">
              {overlayToggleButtons}
              <div className="analysis-overlay-grid-tail">
                {analysisCacheControl}
                {legendButton}
              </div>
            </div>
            {qualityLegend}
            <div className="grid gap-1.5" style={readoutGridStyle}>
              {renderMoveReadout('min-w-0 px-2 py-1.5', readoutLabelClass)}
              {renderBestMoveReadout('min-w-0 px-2 py-1.5', readoutLabelClass)}
              {renderMoveQualityReadout('min-w-0 px-2 py-1.5', readoutLabelClass)}
              <div className="px-2 py-1.5">
                <div className={readoutLabelClass}>{isEn ? 'Black win' : '黑勝率'}</div>
                <div className={[readoutValueClass, 'text-[var(--ui-success)]'].join(' ')}>
                  {typeof winRate === 'number' ? `${(winRate * 100).toFixed(1)}%` : NO_VALUE}
                </div>
              </div>
              <div className="px-2 py-1.5">
                <div className={readoutLabelClass}>{isEn ? 'Score' : '目差'}</div>
                <div className={[readoutValueClass, 'text-[var(--ui-warning)]'].join(' ')}>
                  {scoreLeadLabel}
                </div>
              </div>
              <AnalysisCoverageReadout
                summary={analysisCoverage}
                className="px-2 py-1.5"
                labelClassName={readoutLabelClass}
              />
              {statsActions}
            </div>
          </div>
        ) : (
          <div className="grid gap-1" style={readoutGridStyle}>
            {renderMoveReadout('min-w-0 px-2 py-1', 'text-xs ui-text-faint')}
            {renderBestMoveReadout('min-w-0 px-2 py-1', 'text-xs ui-text-faint')}
            {renderMoveQualityReadout('min-w-0 px-2 py-1', 'text-xs ui-text-faint')}
            <div className="px-2 py-1">
              <div className="text-xs ui-text-faint">{isEn ? 'Black win' : '黑勝率'}</div>
              <div className="font-mono text-sm text-[var(--ui-success)]">
                {typeof winRate === 'number' ? `${(winRate * 100).toFixed(1)}%` : NO_VALUE}
              </div>
            </div>
            <div className="px-2 py-1">
              <div className="text-xs ui-text-faint">{isEn ? 'Score' : '目差'}</div>
              <div className="font-mono text-sm text-[var(--ui-warning)]">
                {scoreLeadLabel}
              </div>
            </div>
            <AnalysisCoverageReadout
              summary={analysisCoverage}
              className="px-2 py-1"
              labelClassName="text-xs ui-text-faint"
            />
            {statsActions}
          </div>
        )}
        <TenukiRow />
        {onToggleMoveExplain && currentNode.gameState.board.length === 19 && (
          <div
            className="mt-2 flex items-center gap-2.5 border-t border-[var(--ui-border)] pt-2"
            data-analysis-move-explain="true"
          >
            <button
              type="button"
              className="panel-action-button"
              onClick={onToggleMoveExplain}
              aria-expanded={moveExplainOpen}
              disabled={!currentNode.analysis || (currentNode.analysis.moves?.length ?? 0) < 2}
              title={
                isEn
                  ? 'Show or hide the move-explanation panel (19×19)'
                  : '展開或收合右側走法解釋（僅 19 路）'
              }
            >
              {moveExplainOpen
                ? isEn
                  ? 'Hide explanation'
                  : '收合解釋'
                : isEn
                  ? 'Explain move'
                  : '解釋此手'}
            </button>
            <div className="min-w-0 flex-1 text-xs leading-snug ui-text-faint">
              {isEn
                ? 'Opens the scrollable motif panel beside the candidates.'
                : '在候選著手旁展開可捲動的概念解釋。'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
