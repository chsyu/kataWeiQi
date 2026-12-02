import React from 'react';
import {
  FaEllipsisH,
  FaEraser,
  FaFlag,
  FaForward,
  FaBrain,
  FaPencilAlt,
  FaRobot,
  FaCalculator,
  FaUndo,
  FaPlay,
  FaBolt,
  FaChartBar,
  FaMap,
  FaSyncAlt,
  FaCrosshairs,
  FaBorderAll,
} from 'react-icons/fa';
import type { AppLocaleId, Player } from '../../types';
import { resolveUiLanguage } from '../../utils/uiText';
import type { AnalysisControlsState } from './types';

type Props = {
  appLocale?: AppLocaleId;
  scoringMode: boolean;
  isEditMode: boolean;
  isAnalysisMode: boolean;
  analysisSummaryOpen: boolean;
  analysisControls: AnalysisControlsState;
  canUndo: boolean;
  canResign: boolean;
  engineOpponent: Player | null;
  hasRegionOfInterest?: boolean;
  isSelectingRegionOfInterest?: boolean;
  onPass: () => void;
  onResign: () => void;
  onToggleScore: () => void;
  onToggleAnalysisSummary: () => void;
  onToggleEdit: () => void;
  onAiMove: () => void;
  onUndo: () => void;
  onStartNewGame: () => void;
  onRotateBoard: () => void;
  onSelectRegion?: () => void;
  onClearRegion?: () => void;
  onFrameAsTsumego?: () => void;
  updateControls: (partial: Partial<AnalysisControlsState>) => void;
  scoreDisabled?: boolean;
  editDisabled?: boolean;
};

/**
 * 棋盤上方工具列（對齊 kayago ActionBar）：Pass／認輸／點目／分析／編輯為主，其餘進溢位選單。
 */
export const BoardActionBar: React.FC<Props> = ({
  appLocale,
  scoringMode,
  isEditMode,
  isAnalysisMode,
  analysisSummaryOpen,
  analysisControls,
  canUndo,
  canResign,
  engineOpponent,
  onPass,
  onResign,
  onToggleScore,
  onToggleAnalysisSummary,
  onToggleEdit,
  onAiMove,
  onUndo,
  onStartNewGame,
  onRotateBoard,
  onSelectRegion,
  onClearRegion,
  onFrameAsTsumego,
  hasRegionOfInterest = false,
  isSelectingRegionOfInterest = false,
  updateControls,
  scoreDisabled = false,
  editDisabled = false,
}) => {
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const [moreOpen, setMoreOpen] = React.useState(false);
  const moreRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [moreOpen]);

  const btn = (active?: boolean) =>
    [
      'inline-flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors',
      active
        ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]'
        : 'text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]',
      'disabled:cursor-not-allowed disabled:opacity-40',
    ].join(' ');

  return (
    <div
      className="flex items-center gap-1 border-b border-[var(--ui-border)] bg-[var(--ui-bar)] px-2 py-1.5"
      role="toolbar"
      aria-label={isEn ? 'Board actions' : '棋盤操作'}
      data-board-action-bar="true"
    >
      <button type="button" className={btn()} onClick={onPass} disabled={scoringMode || isEditMode} title={isEn ? 'Pass' : '停著'}>
        <FaForward size={12} />
        <span className="hidden xs:inline sm:inline">{isEn ? 'Pass' : '停著'}</span>
      </button>
      <button
        type="button"
        className={btn()}
        onClick={onResign}
        disabled={!canResign || scoringMode || isEditMode}
        title={isEn ? 'Resign' : '認輸'}
      >
        <FaFlag size={12} />
        <span className="hidden sm:inline">{isEn ? 'Resign' : '認輸'}</span>
      </button>
      <button
        type="button"
        className={btn(scoringMode)}
        onClick={onToggleScore}
        disabled={scoreDisabled}
        title={isEn ? 'Score' : '點目'}
        aria-pressed={scoringMode}
      >
        <FaCalculator size={12} />
        <span className="hidden sm:inline">{isEn ? 'Score' : '點目'}</span>
      </button>
      <button
        type="button"
        className={btn(analysisSummaryOpen || isAnalysisMode)}
        onClick={onToggleAnalysisSummary}
        title={isEn ? 'Analysis' : '分析'}
        aria-pressed={analysisSummaryOpen}
        data-board-action="analysis"
      >
        <FaBrain size={12} />
        <span className="hidden sm:inline">{isEn ? 'Analyze' : '分析'}</span>
      </button>
      <button
        type="button"
        className={btn(isEditMode)}
        onClick={onToggleEdit}
        disabled={editDisabled}
        title={isEn ? 'Edit' : '編輯'}
        aria-pressed={isEditMode}
      >
        <FaPencilAlt size={12} />
        <span className="hidden sm:inline">{isEn ? 'Edit' : '編輯'}</span>
      </button>
      {onSelectRegion ? (
        <button
          type="button"
          className={btn(isSelectingRegionOfInterest || hasRegionOfInterest)}
          onClick={onSelectRegion}
          disabled={scoringMode || isEditMode}
          title={isEn ? 'Select region to solve' : '框選局部解題'}
          aria-pressed={isSelectingRegionOfInterest || hasRegionOfInterest}
          data-board-action="select-region"
        >
          <FaCrosshairs size={12} />
          <span className="hidden sm:inline">{isEn ? 'Region' : '局部'}</span>
        </button>
      ) : null}

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          className={btn()}
          onClick={onAiMove}
          disabled={scoringMode || isEditMode}
          title={isEn ? 'AI move' : 'AI 走一步'}
        >
          <FaRobot size={13} />
        </button>
        <div className="relative" ref={moreRef}>
          <button
            type="button"
            className={btn(moreOpen)}
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            title={isEn ? 'More' : '更多'}
          >
            <FaEllipsisH size={13} />
          </button>
          {moreOpen ? (
            <div
              role="menu"
              className="absolute right-0 z-30 mt-1 min-w-[11rem] overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] py-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)] disabled:opacity-40"
                onClick={() => {
                  setMoreOpen(false);
                  onUndo();
                }}
                disabled={!canUndo}
              >
                <FaUndo size={12} />
                {isEn ? 'Undo' : '悔棋'}
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  setMoreOpen(false);
                  onStartNewGame();
                }}
              >
                <FaPlay size={12} />
                {isEn ? 'New game' : '開始新棋局'}
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  setMoreOpen(false);
                  onRotateBoard();
                }}
              >
                <FaSyncAlt size={12} />
                {isEn ? 'Rotate board' : '旋轉棋盤'}
              </button>
              {onFrameAsTsumego ? (
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                  onClick={() => {
                    setMoreOpen(false);
                    onFrameAsTsumego();
                  }}
                >
                  <FaBorderAll size={12} />
                  {isEn ? 'Frame as tsumego' : '死活題圍框'}
                </button>
              ) : null}
              {hasRegionOfInterest && onClearRegion ? (
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                  onClick={() => {
                    setMoreOpen(false);
                    onClearRegion();
                  }}
                >
                  <FaEraser size={12} />
                  {isEn ? 'Clear region' : '清除解題區域'}
                </button>
              ) : null}
              <div className="my-1 border-t border-[var(--ui-border)]" />
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  updateControls({ analysisShowHints: !analysisControls.analysisShowHints });
                  setMoreOpen(false);
                }}
              >
                <FaBolt size={12} />
                {isEn ? 'Hints' : '選點'}
                {analysisControls.analysisShowHints ? ' ✓' : ''}
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  updateControls({ analysisShowOwnership: !analysisControls.analysisShowOwnership });
                  setMoreOpen(false);
                }}
              >
                <FaMap size={12} />
                {isEn ? 'Territory' : '領地'}
                {analysisControls.analysisShowOwnership ? ' ✓' : ''}
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  updateControls({ analysisShowPolicy: !analysisControls.analysisShowPolicy });
                  setMoreOpen(false);
                }}
              >
                <FaChartBar size={12} />
                {isEn ? 'Policy' : '策略'}
                {analysisControls.analysisShowPolicy ? ' ✓' : ''}
              </button>
              {engineOpponent ? (
                <p className="px-3 py-1 text-[0.6875rem] text-[var(--ui-text-muted)]">
                  {isEn ? `AI plays ${engineOpponent}` : `AI 執${engineOpponent === 'black' ? '黑' : '白'}`}
                </p>
              ) : null}
              {scoringMode || isEditMode ? (
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                  onClick={() => {
                    setMoreOpen(false);
                    if (scoringMode) onToggleScore();
                    if (isEditMode) onToggleEdit();
                  }}
                >
                  <FaEraser size={12} />
                  {isEn ? 'Exit mode' : '結束模式'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
