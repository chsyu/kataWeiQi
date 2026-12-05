import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import { shallow } from 'zustand/shallow';
import {
  isNineteenByNineteen,
  moveExplainCacheKey,
  runMoveExplanation,
  selectMoveExplainComparison,
  type MoveExplainPayload,
} from '../features/moveExplain';
import {
  formatMotifFit,
  motifDisplayDescription,
  motifDisplayName,
  moveExplainContrastSentence,
} from '../features/moveExplain/moveExplainLocale';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { useGameStore } from '../store/gameStore';
import type { CandidateMove } from '../types';
import { isSuicideLegal } from '../utils/goRules';
import { resolveUiLanguage } from '../utils/uiText';

interface MoveExplainModalProps {
  onClose: () => void;
  preferredNegative?: CandidateMove | null;
}

type Status = 'idle' | 'running' | 'ready' | 'error';

const cache = new Map<string, MoveExplainPayload>();

export const MoveExplainModal: React.FC<MoveExplainModalProps> = ({
  onClose,
  preferredNegative = null,
}) => {
  useEscapeToClose(onClose);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>();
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

    const comparison = selectMoveExplainComparison({
      analysis,
      boardSize: board.length,
      preferredNegative,
    });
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
      preferredNegative,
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
    analysis,
    board,
    canRun,
    currentNode.gameState.currentPlayer,
    currentNode.id,
    isEn,
    preferredNegative,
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

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="modal-panel max-w-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-explain-title"
        data-move-explain-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ui-border)] pb-3">
          <div className="min-w-0">
            <h2 id="move-explain-title" className="text-base font-semibold text-[var(--ui-text)]">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-snug ui-text-faint">{subtitle}</p>
          </div>
          <button
            type="button"
            className="panel-icon-button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : '關閉'}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {status === 'running' && (
            <p className="text-sm ui-text-faint" data-move-explain-status="running">
              {isEn ? 'Comparing continuations…' : '正在比對變化圖…'}
            </p>
          )}

          {status === 'error' && (
            <p className="text-sm text-[var(--ui-danger)]" data-move-explain-status="error">
              {error}
            </p>
          )}

          {status === 'ready' && payload && (
            <div className="space-y-3" data-move-explain-status="ready">
              {payload.result.usedFallback && (
                <p className="text-xs ui-text-faint">
                  {isEn
                    ? 'No motif met the fit threshold; showing the best available match.'
                    : '沒有概念達到吻合門檻，改顯示目前最佳的一條。'}
                </p>
              )}
              {payload.result.selected.length === 0 ? (
                <p className="text-sm ui-text-faint">
                  {isEn ? 'No usable motifs for this comparison.' : '此對比找不到可用的概念。'}
                </p>
              ) : (
                payload.result.selected.map((motif) => (
                  <article
                    key={motif.id}
                    className="rounded-md border border-[var(--ui-border)] bg-[var(--ui-panel-muted)] p-3"
                    data-move-explain-motif={motif.id}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--ui-text)]">
                        {motifDisplayName(motif, lang)}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] ui-text-faint">
                        {formatMotifFit(motif, lang)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                      {moveExplainContrastSentence({
                        positiveGtp: payload.positiveGtp,
                        negativeGtp: payload.negativeGtp,
                        motif,
                        lang,
                      })}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed ui-text-faint">
                      {motifDisplayDescription(motif, lang)}
                    </p>
                  </article>
                ))
              )}
              <p className="text-[11px] leading-snug ui-text-faint">
                {isEn
                  ? 'Motifs adapted from BinProp (MIT). Offline inference only — no external AI call.'
                  : '概念改編自 BinProp（MIT）。僅離線推論，不呼叫外部 AI。'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
