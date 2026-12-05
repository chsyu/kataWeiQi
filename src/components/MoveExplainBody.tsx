import React, { useEffect, useMemo, useRef, useState } from 'react';
import { shallow } from 'zustand/shallow';
import {
  isNineteenByNineteen,
  moveExplainCacheKey,
  orderExplainPair,
  runMoveExplanation,
  selectMoveExplainComparison,
  sameIntersection,
  type MoveExplainPayload,
} from '../features/moveExplain';
import {
  formatMotifFit,
  motifDisplayDescription,
  motifDisplayName,
  moveExplainContrastSentence,
  moveExplainFallbackMessage,
} from '../features/moveExplain/moveExplainLocale';
import { formatBoardMoveLabel } from '../lib/gtp';
import { useGameStore } from '../store/gameStore';
import type { CandidateMove } from '../types';
import { isSuicideLegal } from '../utils/goRules';
import { resolveUiLanguage } from '../utils/uiText';

export interface MoveExplainBodyProps {
  /** 對比時偏好的較佳著手（引擎排序仍會再校正正負）。 */
  preferredPositive?: CandidateMove | null;
  /** 對比時偏好的對照著手；未傳則預設 AI #1 vs #2。 */
  preferredNegative?: CandidateMove | null;
  /** 未排序的兩手；優先於個別 preferred*。 */
  compareMoves?: readonly [CandidateMove, CandidateMove] | null;
  /** 嵌在候選列下方時使用較緊湊樣式。 */
  compact?: boolean;
  /** 是否顯示區塊標題與副標（右側摺疊區用）。 */
  showHeader?: boolean;
  /** 右側面板：允許用下拉改選兩手。 */
  allowPairPicker?: boolean;
}

type Status = 'idle' | 'running' | 'ready' | 'error';

const moveKey = (move: CandidateMove) => `${move.x},${move.y}`;

/** 模組級快取：右側面板與列內展開共用，避免重複 Worker 計算。 */
const cache = new Map<string, MoveExplainPayload>();

function rankedCandidates(moves: readonly CandidateMove[]): CandidateMove[] {
  return [...moves].sort((a, b) => {
    const oa = Number.isFinite(a.order) && a.order >= 0 ? a.order : 0;
    const ob = Number.isFinite(b.order) && b.order >= 0 ? b.order : 0;
    return oa - ob;
  });
}

export const MoveExplainBody: React.FC<MoveExplainBodyProps> = ({
  preferredPositive = null,
  preferredNegative = null,
  compareMoves = null,
  compact = false,
  showHeader = false,
  allowPairPicker = false,
}) => {
  const {
    currentNode,
    appLocale,
    gameRules,
  } = useGameStore(
    (state) => ({
      currentNode: state.currentNode,
      appLocale: state.settings.appLocale,
      gameRules: state.settings.gameRules,
    }),
    shallow,
  );

  const lang = resolveUiLanguage(appLocale);
  const isEn = lang === 'en';
  const board = currentNode.gameState.board;
  const analysis = currentNode.analysis ?? null;
  const suicideLegal = isSuicideLegal(gameRules);
  const candidates = useMemo(
    () => rankedCandidates(analysis?.moves ?? []),
    [analysis],
  );

  const propPair = useMemo(() => {
    if (compareMoves && compareMoves.length === 2 && !sameIntersection(compareMoves[0], compareMoves[1])) {
      return orderExplainPair(compareMoves[0], compareMoves[1]);
    }
    if (
      preferredPositive &&
      preferredNegative &&
      !sameIntersection(preferredPositive, preferredNegative)
    ) {
      return orderExplainPair(preferredPositive, preferredNegative);
    }
    return selectMoveExplainComparison({
      analysis,
      boardSize: board.length,
      preferredPositive,
      preferredNegative,
    });
  }, [analysis, board.length, compareMoves, preferredNegative, preferredPositive]);

  const [pickerPosKey, setPickerPosKey] = useState<string | null>(null);
  const [pickerNegKey, setPickerNegKey] = useState<string | null>(null);

  // 換節點時重設為 #1 vs #2；同一節點分析刷新時保留使用者選取。
  useEffect(() => {
    if (!allowPairPicker) return;
    if (candidates.length < 2) {
      setPickerPosKey(null);
      setPickerNegKey(null);
      return;
    }
    setPickerPosKey((prev) => {
      if (prev && candidates.some((m) => moveKey(m) === prev)) return prev;
      return moveKey(candidates[0]!);
    });
    setPickerNegKey((prev) => {
      if (prev && candidates.some((m) => moveKey(m) === prev)) return prev;
      const first = moveKey(candidates[0]!);
      const second = candidates.find((m) => moveKey(m) !== first) ?? candidates[1]!;
      return moveKey(second);
    });
  }, [allowPairPicker, candidates, currentNode.id]);

  const pickerPositive = useMemo(
    () => (pickerPosKey ? candidates.find((m) => moveKey(m) === pickerPosKey) ?? null : null),
    [candidates, pickerPosKey],
  );
  const pickerNegative = useMemo(
    () => (pickerNegKey ? candidates.find((m) => moveKey(m) === pickerNegKey) ?? null : null),
    [candidates, pickerNegKey],
  );

  const activeComparison = useMemo(() => {
    if (allowPairPicker && pickerPositive && pickerNegative) {
      return selectMoveExplainComparison({
        analysis,
        boardSize: board.length,
        preferredPositive: pickerPositive,
        preferredNegative: pickerNegative,
      });
    }
    return propPair;
  }, [
    allowPairPicker,
    analysis,
    board.length,
    pickerNegative,
    pickerPositive,
    propPair,
  ]);

  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<MoveExplainPayload | null>(null);
  const requestGen = useRef(0);

  const canRun = useMemo(() => {
    if (!isNineteenByNineteen(board)) return false;
    return (analysis?.moves?.length ?? 0) >= 2;
  }, [analysis, board]);

  useEffect(() => {
    if (!canRun || !analysis) {
      setStatus('error');
      setError(
        isEn
          ? !isNineteenByNineteen(board)
            ? 'Move explanations are only available on 19×19.'
            : 'Analyze the position first (need at least two candidates).'
          : !isNineteenByNineteen(board)
            ? '走法解釋僅支援 19 路棋盤。'
            : '請先分析目前局面（至少需要兩個候選著手）。',
      );
      return;
    }

    const comparison = activeComparison;
    if (!comparison) {
      setStatus('error');
      setError(isEn ? 'Need at least two distinct candidate moves.' : '需要兩個不同的候選著手。');
      return;
    }

    const key = moveExplainCacheKey({
      nodeId: currentNode.id,
      positiveGtp: comparison.positiveGtp,
      negativeGtp: comparison.negativeGtp,
    });
    const hit = cache.get(key);
    if (hit) {
      setPayload(hit);
      setStatus('ready');
      setError(null);
      return;
    }

    const gen = ++requestGen.current;
    setStatus('running');
    setError(null);
    void runMoveExplanation({
      board,
      toPlay: currentNode.gameState.currentPlayer,
      analysis,
      preferredPositive: comparison.positive,
      preferredNegative: comparison.negative,
      suicideLegal,
    })
      .then((result) => {
        if (gen !== requestGen.current) return;
        cache.set(
          moveExplainCacheKey({
            nodeId: currentNode.id,
            positiveGtp: result.positiveGtp,
            negativeGtp: result.negativeGtp,
          }),
          result,
        );
        setPayload(result);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (gen !== requestGen.current) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : String(err));
      });
  }, [
    activeComparison,
    analysis,
    board,
    canRun,
    currentNode.gameState.currentPlayer,
    currentNode.id,
    isEn,
    suicideLegal,
  ]);

  const title = isEn ? 'Move explanation' : '走法解釋';
  const subtitle = payload
    ? isEn
      ? `Why ${payload.positiveGtp} over ${payload.negativeGtp}`
      : `為何偏好 ${payload.positiveGtp} 而非 ${payload.negativeGtp}`
    : isEn
      ? 'BinProp-style motifs on 19×19'
      : '以 BinProp 概念解釋 19 路 AI 著手';

  const pad = compact ? 'p-2' : 'p-3';
  const titleSize = compact ? 'text-xs' : 'text-sm';
  const bodySize = compact ? 'text-[11px]' : 'text-xs';

  const onPickFirst = (key: string) => {
    setPickerPosKey(key);
    if (key === pickerNegKey) {
      const other = candidates.find((m) => moveKey(m) !== key);
      if (other) setPickerNegKey(moveKey(other));
    }
  };

  const onPickSecond = (key: string) => {
    setPickerNegKey(key);
    if (key === pickerPosKey) {
      const other = candidates.find((m) => moveKey(m) !== key);
      if (other) setPickerPosKey(moveKey(other));
    }
  };

  const optionLabel = (move: CandidateMove, index: number) => {
    const label = formatBoardMoveLabel(move.x, move.y, board.length);
    return `#${index + 1} ${label}`;
  };

  return (
    <div
      className={`move-explain-body${compact ? ' move-explain-body--compact' : ''}`}
      data-move-explain-body={compact ? 'compact' : 'panel'}
    >
      {showHeader && (
        <div className="mb-2 min-w-0">
          <h3 className={`${titleSize} font-semibold text-[var(--ui-text)]`}>{title}</h3>
          <p className="mt-0.5 text-[11px] leading-snug ui-text-faint">{subtitle}</p>
        </div>
      )}

      {allowPairPicker && canRun && candidates.length >= 2 && (
        <div className="move-explain-pair-picker mb-2" data-move-explain-pair-picker="true">
          <label className="move-explain-pair-field">
            <span className="move-explain-pair-label">{isEn ? 'Move A' : '候選一'}</span>
            <select
              className="move-explain-pair-select"
              value={pickerPosKey ?? ''}
              onChange={(e) => onPickFirst(e.target.value)}
              aria-label={isEn ? 'First candidate to compare' : '比較用候選一手'}
            >
              {candidates.map((move, index) => (
                <option key={`pos-${moveKey(move)}`} value={moveKey(move)}>
                  {optionLabel(move, index)}
                </option>
              ))}
            </select>
          </label>
          <span className="move-explain-pair-vs" aria-hidden="true">
            vs
          </span>
          <label className="move-explain-pair-field">
            <span className="move-explain-pair-label">{isEn ? 'Move B' : '候選二'}</span>
            <select
              className="move-explain-pair-select"
              value={pickerNegKey ?? ''}
              onChange={(e) => onPickSecond(e.target.value)}
              aria-label={isEn ? 'Second candidate to compare' : '比較用候選二手'}
            >
              {candidates.map((move, index) => (
                <option key={`neg-${moveKey(move)}`} value={moveKey(move)}>
                  {optionLabel(move, index)}
                </option>
              ))}
            </select>
          </label>
          <p className="move-explain-pair-hint">
            {isEn
              ? 'Pick any two candidates. Engine rank decides which is explained as stronger.'
              : '可任選兩個候選；解釋方向依引擎排序（較佳為正例、較差為對照）。'}
          </p>
        </div>
      )}

      {!showHeader && payload && status === 'ready' && (
        <p className="mb-2 text-[11px] leading-snug ui-text-faint">{subtitle}</p>
      )}

      {status === 'running' && (
        <p className={`${bodySize} ui-text-faint`} data-move-explain-status="running">
          {isEn ? 'Comparing continuations…' : '正在比對變化圖…'}
        </p>
      )}

      {status === 'error' && (
        <p className={`${bodySize} text-[var(--ui-danger)]`} data-move-explain-status="error">
          {error}
        </p>
      )}

      {status === 'ready' && payload && (
        <div className="space-y-2" data-move-explain-status="ready">
          {/* 低吻合度 fallback：不把演算法術語當正解塞給棋手 */}
          {payload.result.usedFallback || payload.result.selected.length === 0 ? (
            <p className={`${bodySize} ui-text-faint`} data-move-explain-fallback="true">
              {moveExplainFallbackMessage(lang)}
            </p>
          ) : (
            payload.result.selected.map((motif) => (
              <article
                key={motif.id}
                className={`rounded-md border border-[var(--ui-border)] bg-[var(--ui-panel-muted)] ${pad}`}
                data-move-explain-motif={motif.id}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className={`${titleSize} font-semibold text-[var(--ui-text)]`}>
                    {motifDisplayName(motif, lang)}
                  </h4>
                  <span className="shrink-0 text-[10px] ui-text-faint">
                    {formatMotifFit(motif, lang)}
                  </span>
                </div>
                <p className={`mt-1 ${bodySize} leading-relaxed text-[var(--ui-text-muted)]`}>
                  {moveExplainContrastSentence({
                    positiveGtp: payload.positiveGtp,
                    negativeGtp: payload.negativeGtp,
                    motif,
                    lang,
                  })}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed ui-text-faint">
                  {motifDisplayDescription(motif, lang)}
                </p>
              </article>
            ))
          )}
          {!compact && !payload.result.usedFallback && payload.result.selected.length > 0 && (
            <p className="text-[10px] leading-snug ui-text-faint">
              {isEn
                ? 'Offline Go motifs (BinProp-inspired). No external AI call.'
                : '離線棋理概念（靈感來自 BinProp）。不呼叫外部 AI。'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
