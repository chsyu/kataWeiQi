import React, { useMemo, useState } from 'react';
import { shallow } from 'zustand/shallow';
import { useGameStore } from '../store/gameStore';
import { resolveUiLanguage } from '../utils/uiText';
import { copyTextToClipboard } from '../utils/clipboard';
import { isAnswerHidden } from '../utils/mistakeDrill';
import type { CandidateMove } from '../types';
import { DEFAULT_EVAL_THRESHOLDS, getEvaluationClass } from '../utils/nodeAnalysis';
import { evalColorToCss, getKaTrainEvalColors } from '../utils/katrainTheme';
import { formatBoardMoveLabel } from '../lib/gtp';
import {
  formatCandidatePointsLost,
  formatCandidateScore,
  formatCandidateVisits,
  formatCandidateWinRate,
} from '../utils/candidateMoveFormat';
import { MoveExplainBody } from './MoveExplainBody';
import { MOVE_EXPLAIN_BOARD_SIZE } from '../features/moveExplain/boardRows';

/**
 * The engine's candidates as a list, not as circles on the board.
 *
 * The board already says which moves the engine likes and roughly how much, in
 * the place where that matters. What it cannot do is let you read five moves
 * against each other: the labels are sized to fit inside a stone, they carry at
 * most two numbers, and half of them are hidden behind the position. Comparing
 * the top move's score with the fourth's meant hovering each one in turn and
 * remembering the last.
 *
 * Hovering a row lays that move's variation on the board, which is the same
 * thing hovering the point does. Clicking the row that is already on the board
 * plays the move -- which on a touchscreen, where no hover arrives first, makes
 * it tap to preview and tap again to commit.
 */

interface CandidateMoveListProps {
  /** `${x},${y}` of the row whose variation is on the board, or null. */
  hoveredKey: string | null;
  /** Put a candidate's variation on the board (null clears it). */
  onHover: (move: CandidateMove | null) => void;
  /** How many rows to show before the list scrolls. */
  maxRows?: number;
}

const moveKey = (move: CandidateMove) => `${move.x},${move.y}`;

type SortKey = 'rank' | 'win' | 'score' | 'lost' | 'visits' | 'prior' | 'stdev';

/**
 * Column order for a sort: the engine's rank, or the column's own value
 * best-first for the side to play. Win rate and score are Black's, so with
 * White to play the highest figure is White's worst move and went on top.
 */
const sortCandidates = (moves: CandidateMove[], key: SortKey, toPlay: 'black' | 'white'): CandidateMove[] => {
  if (key === 'rank') return moves;
  const forMover = toPlay === 'white' ? -1 : 1;
  const value = (m: CandidateMove): number => {
    switch (key) {
      case 'win': return forMover * m.winRate;
      case 'score': return forMover * m.scoreLead;
      case 'lost': return -m.pointsLost;
      case 'visits': return m.visits;
      case 'prior': return m.prior ?? -1;
      case 'stdev': return -(m.scoreStdev ?? Infinity);
    }
  };
  return [...moves].sort((a, b) => value(b) - value(a) || a.order - b.order);
};

const formatPrior = (prior: number | undefined): string =>
  typeof prior === 'number' && Number.isFinite(prior) ? `${(prior * 100).toFixed(prior >= 0.1 ? 0 : 1)}%` : '—';

const formatStdev = (stdev: number | undefined): string =>
  typeof stdev === 'number' && Number.isFinite(stdev) ? `±${stdev.toFixed(1)}` : '—';

/**
 * Coach wording for a candidate: the quality word and what the move costs.
 *
 * `pointsLost` is measured against the position's own evaluation, not against
 * the top candidate, so "N points behind the best move" was wrong whenever the
 * search had found something better than it first thought: F3 read "0.3
 * behind the best" beside a G2 1.9 points ahead of it, and a zero-cost move
 * that was not the top one read as "the engine's top choice".
 */
const coachQualityText = (quality: string, pointsLost: number, isEn: boolean): string => {
  const lost = Number.isFinite(pointsLost) ? Math.max(0, pointsLost) : 0;
  if (isEn) {
    if (lost < 0.05) return `${quality}, costs nothing by the engine's estimate`;
    return `${quality}, costs about ${lost.toFixed(1)} points by the engine's estimate`;
  }
  if (lost < 0.05) return `${quality}，依引擎估計幾乎不損目`;
  return `${quality}，依引擎估計約損 ${lost.toFixed(1)} 目`;
};

export const CandidateMoveList: React.FC<CandidateMoveListProps> = ({ hoveredKey, onHover, maxRows = 8 }) => {
  const { moves, nodeId, toPlay, drillHidesAnswer, boardSize, playMove, passTurn, trainerTheme, thresholds, analysisExperience, isAnalysisMode, topK, lowVisits, addPvVariation, appLocale } = useGameStore(
    (state) => ({
      moves: state.currentNode.analysis?.moves ?? null,
      nodeId: state.currentNode.id,
      toPlay: state.currentNode.gameState.currentPlayer,
      topK: state.settings.katagoTopK,
      lowVisits: state.settings.trainerLowVisits,
      addPvVariation: state.addPvVariation,
      // A drill asking about this position is asking for exactly this list.
      drillHidesAnswer: isAnswerHidden(state, state.currentNode.id),
      boardSize: state.currentNode.gameState.board.length,
      playMove: state.playMove,
      passTurn: state.passTurn,
      trainerTheme: state.settings.trainerTheme,
      thresholds: state.settings.trainerEvalThresholds,
      analysisExperience: state.settings.analysisExperience,
      isAnalysisMode: state.isAnalysisMode,
      appLocale: state.settings.appLocale,
    }),
    shallow
  );
  const isEn = resolveUiLanguage(appLocale) === 'en';

  const evalColors = useMemo(() => getKaTrainEvalColors(trainerTheme), [trainerTheme]);
  /**
   * The board fades a candidate the search has barely looked at, and Settings
   * promises it does ("Candidates searched fewer times than this are drawn
   * faded: the engine has barely looked at them, so their numbers are rough").
   * This list did not, so a move read once sat beside the top move with the
   * same weight -- and once the columns became sortable, sorting by Score put
   * its noise at the top. Same rule as `GoBoard`, including the exemption for
   * the engine's own pick, which is the best reading available however thin.
   */
  const lowVisitsThreshold = Math.max(1, lowVisits);
  const evalThresholds = thresholds.length > 0 ? thresholds : DEFAULT_EVAL_THRESHOLDS;
  const isPro = analysisExperience === 'pro';
  const qualityLabels = isEn
    ? (['Blunder', 'Mistake', 'Inaccuracy', 'Slight', 'Good', 'Best'] as const)
    : (['惡手', '失誤', '緩手', '稍損', '好手', '最佳'] as const);
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  // Pro can open two more columns: the policy prior and the score's spread.
  // Off by default so the narrow panel keeps its four figures readable.
  const [detail, setDetail] = useState(false);
  const showDetail = isPro && detail;
  // One row at a time may open its principal variation as text.
  const [openPv, setOpenPv] = useState<{ nodeId: string; key: string } | null>(null);
  const pvOpenKey = openPv?.nodeId === nodeId ? openPv.key : null;
  // 19 路走法解釋：先點一手、再點另一手，比較該對候選。
  const [explainPickKey, setExplainPickKey] = useState<{ nodeId: string; key: string } | null>(null);
  const [explainPair, setExplainPair] = useState<{
    nodeId: string;
    aKey: string;
    bKey: string;
    anchorKey: string;
  } | null>(null);
  const pickKey = explainPickKey?.nodeId === nodeId ? explainPickKey.key : null;
  const activePair = explainPair?.nodeId === nodeId ? explainPair : null;
  const explainOpenKey = activePair?.anchorKey ?? null;
  const pvListId = React.useId();
  const explainListId = React.useId();
  const canExplainMoves = boardSize === MOVE_EXPLAIN_BOARD_SIZE && (moves?.length ?? 0) >= 2;

  const clearExplainSelection = () => {
    setExplainPickKey(null);
    setExplainPair(null);
  };

  const onExplainToggle = (key: string) => {
    if (activePair && (activePair.aKey === key || activePair.bKey === key)) {
      clearExplainSelection();
      return;
    }
    if (pickKey === key) {
      setExplainPickKey(null);
      return;
    }
    if (pickKey && pickKey !== key) {
      setExplainPair({ nodeId, aKey: pickKey, bKey: key, anchorKey: key });
      setExplainPickKey(null);
      return;
    }
    setExplainPair(null);
    setExplainPickKey({ nodeId, key });
  };

  const pairMoves = useMemo(() => {
    if (!activePair || !moves) return null;
    const a = moves.find((m) => moveKey(m) === activePair.aKey);
    const b = moves.find((m) => moveKey(m) === activePair.bKey);
    if (!a || !b) return null;
    return [a, b] as const;
  }, [activePair, moves]);
  const clearPreviewOnBlur = (event: React.FocusEvent<HTMLButtonElement>) => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.parentElement?.contains(event.relatedTarget)) onHover(null);
  };

  // The list used to stop at 24 rows whatever Settings said; the engine
  // itself is asked for up to 50.
  const visibleCap = Math.max(1, Math.min(Number.isFinite(topK) ? topK : 10, 50));
  const rows = useMemo(() => {
    if (drillHidesAnswer) return [];
    const visibleMoves = (moves ?? []).filter(move => (move.x >= 0 && move.y >= 0) || (move.x === -1 && move.y === -1)).slice(0, visibleCap);
    return sortCandidates(visibleMoves, isPro ? sortKey : 'rank', toPlay);
  }, [drillHidesAnswer, isPro, moves, sortKey, toPlay, visibleCap]);

  const sortButton = (key: SortKey, label: string, title: string) => (
    <button
      type="button"
      className={`cl-num cl-sort${sortKey === key ? ' is-sorted' : ''}`}
      onClick={() => setSortKey(sortKey === key ? 'rank' : key)}
      title={`${title}. Click to sort by it; click again for the engine's order.`}
      aria-label={`Sort by ${label.toLowerCase()}`}
      aria-pressed={sortKey === key}
    >
      {label}
    </button>
  );

  if (rows.length === 0) {
    // Three different nothings. Saying "no candidates" while a drill is
    // deliberately withholding them would blame the engine for the silence.
    const emptyText = drillHidesAnswer
      ? (isEn ? 'Hidden while the drill is asking about this position.' : '練習題進行中，此處暫不顯示答案。')
      : isAnalysisMode
        ? (isEn ? 'No candidates for this position yet.' : '此局面尚無候選著手。')
        : (isEn ? 'Turn on analysis to rank the moves here.' : '開啟分析後，此處會依評分排列著手。');
    return <div className="px-3 py-2 text-xs ui-text-faint">{emptyText}</div>;
  }

  return (
    <div
      className="candidate-list"
      data-analysis-experience={analysisExperience}
      data-candidate-detail={showDetail ? 'true' : 'false'}
      data-candidate-sort={isPro ? sortKey : 'rank'}
      style={{
        maxHeight: explainOpenKey
          ? `calc(${maxRows} * var(--candidate-row-height, 1.75rem) + 1.5rem + 14rem)`
          : `calc(${maxRows} * var(--candidate-row-height, 1.75rem) + 1.5rem)`,
      }}
    >
      {canExplainMoves && pickKey && (
        <p className="candidate-explain-hint" data-candidate-explain-hint="pick">
          {isEn
            ? 'Tap ? on another candidate to compare.'
            : '再點另一手的「解」以比較這兩手。'}
          <button type="button" className="candidate-explain-hint-cancel" onClick={clearExplainSelection}>
            {isEn ? 'Cancel' : '取消'}
          </button>
        </p>
      )}
      <div className="candidate-list-head">
        <span className="cl-rank" aria-hidden="true">#</span>
        <span className="cl-move">
          <span aria-hidden="true">{isEn ? 'Move' : '著手'}</span>
          {isPro && (
            <button
              type="button"
              className={`cl-detail-toggle${showDetail ? ' is-on' : ''}`}
              onClick={() => setDetail((v) => !v)}
              aria-pressed={showDetail}
              aria-label={showDetail ? 'Hide prior and spread columns' : 'Show prior and spread columns'}
              title={showDetail ? 'Hide the policy prior and score spread' : 'Show the policy prior and score spread'}
            >
              {showDetail ? '−' : '+'}
            </button>
          )}
        </span>
        {isPro ? (
          <>
            {sortButton('win', isEn ? 'B win' : '黑勝率', isEn ? "Black's win rate after this move, whoever is to play" : '此手後黑方勝率（無論誰行棋）')}
            {sortButton('score', isEn ? 'Score' : '目差', isEn ? 'Score lead for Black after this move' : '此手後黑方目差領先')}
            {sortButton('lost', isEn ? 'Lost' : '損目', isEn ? "Points lost against the position's evaluation" : '相對盤面評估的損目')}
            {sortButton('visits', isEn ? 'Visits' : '訪問', isEn ? 'How many times the search read this move' : '搜索讀過此手的次數')}
            {showDetail && sortButton('prior', isEn ? 'Prior' : '先驗', isEn ? "The policy net's first instinct for this move, before any search" : '策略網路在搜索前對此手的先驗')}
            {showDetail && sortButton('stdev', isEn ? 'Std' : '標準差', isEn ? 'Spread of the score estimates behind this move: wider means less settled' : '此手目差估計的離散程度：越大越不安定')}
          </>
        ) : (
          <span className="cl-quality" aria-hidden="true">{isEn ? 'Quality' : '評價'}</span>
        )}
      </div>
      <ul className="candidate-list-rows">
        {rows.map((move, index) => {
          const key = moveKey(move);
          const label = formatBoardMoveLabel(move, boardSize);
          const cls = getEvaluationClass(move.pointsLost, evalThresholds, evalColors.length);
          const dot = evalColorToCss(evalColors[cls] ?? evalColors[evalColors.length - 1]!);
          const rank = Number.isFinite(move.order) && move.order >= 0 ? move.order + 1 : index + 1;
          const uncertain = move.order !== 0 && move.visits < lowVisitsThreshold;
          const uncertainNote = uncertain
            ? isEn
              ? ` Read only ${formatCandidateVisits(move.visits)} ${move.visits === 1 ? 'time' : 'times'}, so these numbers are rough.`
              : ` 僅讀過 ${formatCandidateVisits(move.visits)} 次，數字較粗略。`
            : '';
          const hasPv = (move.pv?.length ?? 0) > 1;
          const pvId = `${pvListId}-pv-${move.x}-${move.y}`;
          const explainId = `${explainListId}-explain-${move.x}-${move.y}`;
          const explainOpen = explainOpenKey === key;
          return (
            <li key={key}>
              <div
                className={`candidate-row-group${hasPv ? ' has-pv' : ''}${canExplainMoves ? ' has-explain' : ''}`}
                onPointerEnter={event => { if (event.pointerType !== 'touch') onHover(move); }}
                onPointerLeave={event => { if (event.pointerType !== 'touch') onHover(null); }}
              >
                <button
                  type="button"
                  data-candidate-uncertain={uncertain ? 'true' : undefined}
                  className={`candidate-row${hoveredKey === key ? ' is-active' : ''}${uncertain ? ' is-uncertain' : ''}`}
                  // Touch focus and compatibility mouse events arrive before
                  // click. Previewing there made the very first tap play it.
                  onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHover(move); }}
                  onBlur={clearPreviewOnBlur}
                  onClick={() => {
                    // A row plays its move, but only once it is the row on the
                    // board: with a mouse that is already true by the time the
                    // click lands, and on a touchscreen -- where there is no
                    // hover to arrive first -- it makes the first tap show the
                    // variation and the second commit to it. Same shape as the
                    // board's own tap-to-confirm, without needing to ask what
                    // kind of pointer this is.
                    if (hoveredKey !== key) {
                      onHover(move);
                      return;
                    }
                    onHover(null);
                    if (move.x === -1 && move.y === -1) passTurn();
                    else playMove(move.x, move.y);
                  }}
                  title={
                    isPro
                      ? `${hoveredKey === key ? 'Play' : 'Preview'} ${label}. ${formatCandidateWinRate(move.winRate)} Black win rate, score ${formatCandidateScore(move.scoreLead)}, ${formatCandidateVisits(move.visits)} visits.${uncertainNote}`
                      : isEn
                        ? `${hoveredKey === key ? 'Play' : 'Preview'} ${label}: ${coachQualityText(qualityLabels[cls] ?? 'Good', move.pointsLost, true)}.${uncertainNote}`
                        : `${hoveredKey === key ? '落子' : '預覽'} ${label}：${coachQualityText(qualityLabels[cls] ?? '好手', move.pointsLost, false)}。${uncertainNote}`
                  }
                  aria-label={
                    isPro
                      ? isEn
                        ? `Candidate ${rank}: ${label}, ${formatCandidateWinRate(move.winRate)} Black win rate, score ${formatCandidateScore(move.scoreLead)}, ${formatCandidatePointsLost(move.pointsLost)} points.${uncertainNote} ${hoveredKey === key ? 'Play it' : 'Show its variation'}.`
                        : `候選 ${rank}：${label}，黑勝率 ${formatCandidateWinRate(move.winRate)}，目差 ${formatCandidateScore(move.scoreLead)}，損 ${formatCandidatePointsLost(move.pointsLost)} 目。${uncertainNote} ${hoveredKey === key ? '落此手' : '顯示變化'}。`
                      : isEn
                        ? `Candidate ${rank}: ${label}, ${coachQualityText(qualityLabels[cls] ?? 'Good', move.pointsLost, true)}.${uncertainNote} ${hoveredKey === key ? 'Play it' : 'Show its variation'}.`
                        : `候選 ${rank}：${label}，${coachQualityText(qualityLabels[cls] ?? '好手', move.pointsLost, false)}。${uncertainNote} ${hoveredKey === key ? '落此手' : '顯示變化'}。`
                  }
                >
                  <span className="cl-rank">{rank}</span>
                  <span className="cl-move">
                    <span className="cl-dot" style={{ backgroundColor: dot }} aria-hidden="true" />
                    {label}
                  </span>
                  {isPro ? (
                    <>
                      <span className="cl-num">{formatCandidateWinRate(move.winRate)}</span>
                      <span className="cl-num">{formatCandidateScore(move.scoreLead)}</span>
                      <span className="cl-num cl-lost">{formatCandidatePointsLost(move.pointsLost)}</span>
                      <span className="cl-num ui-text-faint">{formatCandidateVisits(move.visits)}</span>
                      {showDetail && <span className="cl-num ui-text-faint">{formatPrior(move.prior)}</span>}
                      {showDetail && <span className="cl-num ui-text-faint">{formatStdev(move.scoreStdev)}</span>}
                    </>
                  ) : (
                    <span className="cl-quality">{qualityLabels[cls] ?? (isEn ? 'Good' : '好手')}</span>
                  )}
                </button>
                {canExplainMoves && (
                  <button
                    type="button"
                    className={`cl-explain-toggle${explainOpen ? ' is-open' : ''}${pickKey === key ? ' is-picked' : ''}${
                      activePair && (activePair.aKey === key || activePair.bKey === key) ? ' is-paired' : ''
                    }`}
                    aria-expanded={explainOpen}
                    aria-controls={explainId}
                    aria-pressed={pickKey === key || Boolean(activePair && (activePair.aKey === key || activePair.bKey === key))}
                    aria-label={
                      explainOpen
                        ? isEn
                          ? `Hide comparison involving ${label}`
                          : `收合含 ${label} 的比較解釋`
                        : pickKey === key
                          ? isEn
                            ? `${label} selected; tap another candidate`
                            : `已選 ${label}；再選另一手`
                          : pickKey
                            ? isEn
                              ? `Compare with ${label}`
                              : `與 ${label} 比較`
                            : isEn
                              ? `Select ${label} for comparison`
                              : `選 ${label} 作為比較一手`
                    }
                    title={
                      explainOpen
                        ? isEn
                          ? 'Hide comparison'
                          : '收合比較'
                        : pickKey === key
                          ? isEn
                            ? 'Selected — tap again to cancel'
                            : '已選取 — 再點取消'
                          : pickKey
                            ? isEn
                              ? 'Compare with the selected candidate'
                              : '與已選著手比較'
                            : isEn
                              ? 'Select first candidate, then another'
                              : '先選一手，再選另一手比較'
                    }
                    onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHover(move); }}
                    onBlur={clearPreviewOnBlur}
                    onClick={() => onExplainToggle(key)}
                  >
                    {isEn ? '?' : '解'}
                  </button>
                )}
                {hasPv && (
                  <button
                    type="button"
                    className={`cl-pv-toggle${pvOpenKey === key ? ' is-open' : ''}`}
                    aria-expanded={pvOpenKey === key}
                    aria-controls={pvId}
                    aria-label={pvOpenKey === key ? `Hide the variation after ${label}` : `Show the variation after ${label} as text`}
                    title={pvOpenKey === key ? 'Hide variation' : 'Show variation as text'}
                    onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHover(move); }}
                    onBlur={clearPreviewOnBlur}
                    onClick={() => setOpenPv(pvOpenKey === key ? null : { nodeId, key })}
                  >
                    ›
                  </button>
                )}
              </div>
              {hasPv && (
                <div
                  id={pvId}
                  hidden={pvOpenKey !== key}
                  className={pvOpenKey === key ? 'cl-pv' : undefined}
                  data-candidate-pv={pvOpenKey === key ? key : undefined}
                >
                  {pvOpenKey === key && move.pv && (
                    <>
                      <span className="cl-pv-line">
                        {move.pv.map((step, stepIndex) => (
                          <span key={`${step}-${stepIndex}`} className="cl-pv-step">{step}</span>
                        ))}
                      </span>
                      <span className="cl-pv-actions">
                        <button
                          type="button"
                          className="cl-pv-action"
                          onClick={() => {
                            void copyTextToClipboard(move.pv!.join(' ')).then((ok) =>
                              useGameStore.setState({ notification: { message: ok ? 'Variation copied.' : 'Could not copy the variation.', type: ok ? 'success' : 'error' } })
                            );
                          }}
                        >
                          Copy
                        </button>
                        <button type="button" className="cl-pv-action" onClick={() => addPvVariation(move.pv ?? [])}>
                          Keep in tree
                        </button>
                      </span>
                    </>
                  )}
                </div>
              )}
              {canExplainMoves && (
                <div
                  id={explainId}
                  hidden={!explainOpen}
                  className={explainOpen ? 'cl-explain' : undefined}
                  data-candidate-explain={explainOpen ? key : undefined}
                >
                  {explainOpen && pairMoves && (
                    <MoveExplainBody
                      compact
                      compareMoves={pairMoves}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
