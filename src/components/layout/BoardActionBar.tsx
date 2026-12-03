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
  /** 對局進行中才顯示悔棋／認輸。 */
  isGameInProgress?: boolean;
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
 * 棋盤上方工具列：Pass／點目／分析／編輯為主；對局進行中才顯示悔棋與認輸。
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
  isGameInProgress = false,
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
      {isGameInProgress ? (
        <>
          <button
            type="button"
            className={btn()}
            onClick={onUndo}
            disabled={!canUndo || scoringMode || isEditMode}
            title={isEn ? 'Undo' : '悔棋'}
            data-board-action="undo"
          >
            <FaUndo size={12} />
            <span>{isEn ? 'Undo' : '悔棋'}</span>
          </button>
          <button
            type="button"
            className={[
              btn(),
              'border border-rose-500/40 text-rose-400 hover:bg-rose-500/15',
            ].join(' ')}
            onClick={onResign}
            disabled={!canResign || scoringMode || isEditMode}
            title={isEn ? 'Resign' : '認輸'}
            data-board-action="resign"
          >
            <FaFlag size={12} />
            <span>{isEn ? 'Resign' : '認輸'}</span>
          </button>
        </>
      ) : null}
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
                  data-board-action="frame-tsumego"
                >
                  <FaBorderAll size={12} />
                  {isEn ? 'Frame tsumego' : '死活題圍框'}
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
                  {isEn ? 'Clear region' : '清除局部'}
                </button>
              ) : null}
              <div className="my-1 border-t border-[var(--ui-border)]" />
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  setMoreOpen(false);
                  updateControls({ analysisShowHints: !analysisControls.analysisShowHints });
                }}
              >
                <FaBolt size={12} />
                {isEn ? 'Hints' : '選點'}
                <span className="ml-auto text-xs opacity-60">{analysisControls.analysisShowHints ? (isEn ? 'On' : '開') : (isEn ? 'Off' : '關')}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  setMoreOpen(false);
                  updateControls({ analysisShowOwnership: !analysisControls.analysisShowOwnership });
                }}
              >
                <FaMap size={12} />
                {isEn ? 'Territory' : '領地'}
                <span className="ml-auto text-xs opacity-60">{analysisControls.analysisShowOwnership ? (isEn ? 'On' : '開') : (isEn ? 'Off' : '關')}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                onClick={() => {
                  setMoreOpen(false);
                  updateControls({ analysisShowEval: !analysisControls.analysisShowEval });
                }}
              >
                <FaChartBar size={12} />
                {isEn ? 'Eval dots' : '評價點'}
                <span className="ml-auto text-xs opacity-60">{analysisControls.analysisShowEval ? (isEn ? 'On' : '開') : (isEn ? 'Off' : '關')}</span>
              </button>
              {engineOpponent ? (
                <div className="px-3 py-2 text-xs text-[var(--ui-text-muted)]">
                  {isEn ? `Engine plays ${engineOpponent}` : `引擎執${engineOpponent === 'black' ? '黑' : '白'}`}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
