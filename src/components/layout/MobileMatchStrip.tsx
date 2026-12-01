import React, { useState } from 'react';
import {
  FaChevronDown,
  FaFlag,
  FaMinus,
  FaPlay,
  FaPlus,
  FaTimes,
  FaUndo,
} from 'react-icons/fa';
import type { AppLocaleId, GameSettings, Player } from '../../types';
import {
  KATRAIN_KOMI_PRESETS,
  formatAiBadgeLabel,
  stepKomi,
} from '../../utils/playerSetup';
import { resolveUiLanguage } from '../../utils/uiText';

interface MobileMatchStripProps {
  currentPlayer: Player;
  blackName: string;
  whiteName: string;
  blackRank: string;
  whiteRank: string;
  /** Black stones taken off the board, i.e. what White has captured. */
  capturedBlack: number;
  /** White stones taken off the board, i.e. what Black has captured. */
  capturedWhite: number;
  boardSize: number;
  komi: number;
  handicap: number;
  appLocale?: AppLocaleId;
  /** 目前對局執子身分顯示（設定已統一移至「開始新棋局」Modal） */
  isAiPlaying?: boolean;
  aiColor?: Player | null;
  aiStrategy?: GameSettings['aiStrategy'];
  aiRankKyu?: number;
  /** 對局狀態：決定棋盤上方顯示「開始新棋局」或「悔棋 / 認輸」 */
  moveCount?: number;
  isGameEnded?: boolean;
  onUndo?: () => void;
  onResign?: () => void;
  onStartNewGame?: () => void;
  onChangeKomi?: (komi: number) => void;
}

/**
 * 棋盤上方對局狀態與操作列：
 * - 顯示黑白雙方執子身分（人類 / AI 棋力）、提子數、路數與貼目。
 * - 開局前或終局後：顯示「開始新棋局」按鈕（點擊開啟 Modal 設定黑白棋力、棋盤大小與貼目）。
 * - 對局進行中（已落子且未終局）：改為「悔棋」與「認輸」操作按鈕。
 */
export const MobileMatchStrip: React.FC<MobileMatchStripProps> = ({
  currentPlayer,
  blackName,
  whiteName,
  blackRank,
  whiteRank,
  capturedBlack,
  capturedWhite,
  boardSize,
  komi,
  handicap,
  appLocale,
  isAiPlaying = false,
  aiColor = null,
  aiStrategy = 'rank',
  aiRankKyu = 4,
  moveCount = 0,
  isGameEnded = false,
  onUndo,
  onResign,
  onStartNewGame,
  onChangeKomi,
}) => {
  const [komiOpen, setKomiOpen] = useState(false);
  const [komiDraft, setKomiDraft] = useState<string>(String(komi));
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const komiInteractive = Boolean(onChangeKomi);
  const showRoleBadges = Boolean(onStartNewGame || onUndo || onResign);

  const blackIsAi = isAiPlaying && aiColor === 'black';
  const whiteIsAi = isAiPlaying && aiColor === 'white';
  const aiBadge = formatAiBadgeLabel(aiStrategy, aiRankKyu, appLocale);
  const humanLabel = isEn ? 'Human' : '人類';

  // 只要已落子，或已開啟 AI 對局且尚未終局，就視為對局進行中，避免開局第 0 手仍顯示「開始新棋局」造成誤會
  const isInProgress = (moveCount > 0 || isAiPlaying) && !isGameEnded;
  const showActionRow = Boolean((isInProgress && (onUndo || onResign)) || (!isInProgress && onStartNewGame));

  const toggleKomiPopover = () => {
    setKomiDraft(String(komi));
    setKomiOpen((prev) => !prev);
  };

  const applyKomi = (nextKomi: number) => {
    if (!onChangeKomi || !Number.isFinite(nextKomi)) return;
    const clamped = Math.max(-150, Math.min(150, Number(nextKomi.toFixed(1))));
    onChangeKomi(clamped);
    setKomiDraft(String(clamped));
  };

  return (
    <div className="w-full shrink-0 relative flex flex-col gap-1 px-2.5 pt-0.5 overflow-x-hidden" data-mobile-match-strip-wrapper="true">
      {/* 精簡純文字對局資訊列（減少垂直佔位，把最大空間留給 19 路棋盤） */}
      <div
        className="flex items-center justify-between gap-1.5 min-w-0 text-[11px] leading-tight text-[var(--ui-text-muted)]"
        role="group"
        aria-label="Match status"
        data-mobile-match-strip="true"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
          <span
            className={['inline-flex items-center gap-1 min-w-0 truncate', currentPlayer === 'black' ? 'text-[var(--ui-text)] font-semibold' : ''].join(' ')}
            data-mobile-match-player="black"
            data-to-move={currentPlayer === 'black' ? 'true' : 'false'}
          >
            <span className="mobile-bottom-stone mobile-bottom-stone-black shrink-0" aria-hidden="true" />
            <span className="truncate">
              {(!blackName.trim() || (!isEn && blackName.trim() === 'Black')) ? (isEn ? 'Black' : '黑方') : blackName.trim()}
              {showRoleBadges ? ` ${blackIsAi ? aiBadge : humanLabel}` : blackRank ? ` ${blackRank}` : ''}
              {capturedWhite > 0 ? ` +${capturedWhite}` : ''}
            </span>
          </span>
          <span className="opacity-40" aria-hidden="true">·</span>
          <span
            className={['inline-flex items-center gap-1 min-w-0 truncate', currentPlayer === 'white' ? 'text-[var(--ui-text)] font-semibold' : ''].join(' ')}
            data-mobile-match-player="white"
            data-to-move={currentPlayer === 'white' ? 'true' : 'false'}
          >
            <span className="mobile-bottom-stone mobile-bottom-stone-white shrink-0" aria-hidden="true" />
            <span className="truncate">
              {(!whiteName.trim() || (!isEn && whiteName.trim() === 'White')) ? (isEn ? 'White' : '白方') : whiteName.trim()}
              {showRoleBadges ? ` ${whiteIsAi ? aiBadge : humanLabel}` : whiteRank ? ` ${whiteRank}` : ''}
              {capturedBlack > 0 ? ` +${capturedBlack}` : ''}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
          <span aria-hidden="true">{boardSize}×{boardSize}</span>
          {handicap > 0 ? <span aria-hidden="true">H{handicap}</span> : null}
          {komiInteractive ? (
            <button
              type="button"
              onClick={toggleKomiPopover}
              aria-expanded={komiOpen}
              data-mobile-komi-trigger="true"
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--ui-text)] hover:text-[var(--ui-accent)] transition-colors touch-manipulation"
            >
              <span>{isEn ? `komi ${komi}` : `貼目 ${komi}`}</span>
              <FaChevronDown size={7} className="opacity-65 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <span>{isEn ? `komi ${komi}` : `貼目 ${komi}`}</span>
          )}
        </div>
      </div>

      {/* 對局階段控制列：精簡高度，把更多空間留給棋盤；下棋中顯示「悔棋 / 認輸」，開局前或終局後顯示「開始新棋局」 */}
      {showActionRow && (
        <div
          className="flex items-center justify-between gap-1.5 pb-0.5"
          data-mobile-match-actions={isInProgress ? 'in-progress' : 'new-game'}
        >
          {isInProgress ? (
            <div className="flex items-center gap-1.5 w-full">
              {onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={moveCount === 0}
                  data-mobile-undo-button="true"
                  className="flex-1 min-h-8 rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] hover:bg-[var(--ui-surface)] px-2.5 py-1 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                >
                  <FaUndo size={11} aria-hidden="true" />
                  <span>{isEn ? 'Undo' : '悔棋'}</span>
                </button>
              )}
              {onResign && (
                <button
                  type="button"
                  onClick={onResign}
                  data-mobile-resign-button="true"
                  className="flex-1 min-h-8 rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 px-2.5 py-1 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                >
                  <FaFlag size={11} aria-hidden="true" />
                  <span>{isEn ? 'Resign' : '認輸'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center w-full">
              {onStartNewGame && (
                <button
                  type="button"
                  onClick={onStartNewGame}
                  data-mobile-new-game-button="true"
                  className="w-full min-h-8 rounded-md bg-[var(--ui-surface-2)] border border-[var(--ui-border)] text-[var(--ui-text)] hover:bg-[var(--ui-surface)] px-3 py-1 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                >
                  <FaPlay size={10} aria-hidden="true" />
                  <span>{isEn ? 'Start New Game (Players & Strength)' : '開始新棋局（設定黑白與棋力）'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 棋盤上方快速貼目設定卡片 */}
      {komiInteractive && komiOpen && (
        <div
          role="dialog"
          aria-label={isEn ? 'Komi setup' : '貼目設定'}
          data-komi-setup-popover="true"
          className="mt-0.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] p-2.5 shadow-lg flex flex-col gap-2 text-xs z-30 relative"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--ui-text)]">
              {isEn ? 'Komi (points given to White)' : '貼目設定（黑貼白目數）'}
            </span>
            <button
              type="button"
              onClick={() => setKomiOpen(false)}
              aria-label={isEn ? 'Close komi setup' : '關閉貼目設定'}
              className="p-1 rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)]"
            >
              <FaTimes size={11} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {KATRAIN_KOMI_PRESETS.map((presetKomi) => {
              const selected = Math.abs(komi - presetKomi) < 0.01;
              return (
                <button
                  key={presetKomi}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => applyKomi(presetKomi)}
                  className={[
                    'min-h-8 rounded px-2.5 py-1 text-xs font-medium border transition-colors tabular-nums',
                    selected
                      ? 'bg-[var(--ui-accent)] text-white border-transparent'
                      : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                  ].join(' ')}
                >
                  {presetKomi}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--ui-border)]">
            <button
              type="button"
              aria-label={isEn ? 'Decrease komi by 0.5' : '貼目減 0.5'}
              onClick={() => applyKomi(stepKomi(komi, -0.5))}
              className="min-h-8 min-w-8 rounded border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center hover:bg-[var(--ui-surface)]"
            >
              <FaMinus size={10} aria-hidden="true" />
            </button>
            <input
              type="number"
              step="0.5"
              aria-label={isEn ? 'Custom komi' : '自訂貼目'}
              value={komiDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setKomiDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== '' && Number.isFinite(parsed)) {
                  onChangeKomi?.(Math.max(-150, Math.min(150, Number(parsed.toFixed(1)))));
                }
              }}
              className="flex-1 min-w-0 ui-input rounded border px-2 py-1 text-center text-xs tabular-nums text-[var(--ui-text)]"
            />
            <button
              type="button"
              aria-label={isEn ? 'Increase komi by 0.5' : '貼目加 0.5'}
              onClick={() => applyKomi(stepKomi(komi, 0.5))}
              className="min-h-8 min-w-8 rounded border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text)] inline-flex items-center justify-center hover:bg-[var(--ui-surface)]"
            >
              <FaPlus size={10} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

MobileMatchStrip.displayName = 'MobileMatchStrip';
