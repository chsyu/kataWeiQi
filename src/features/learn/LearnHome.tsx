import React from 'react';
import {
  FaBookOpen,
  FaChartLine,
  FaTimes,
  FaTrophy,
  FaRedo,
  FaGraduationCap,
  FaPuzzlePiece,
  FaMagic,
} from 'react-icons/fa';
import { useEscapeToClose } from '../../hooks/useEscapeToClose';
import { useLearnStore } from '../../store/learnStore';
import { useTournamentStore } from '../../store/tournamentStore';
import {
  formatKyuEstimate,
  formatStudyScore,
  LEARN_PERIOD_OPTIONS,
  phaseLabelZh,
  phaseLabelEn,
} from '../../utils/learnMetrics';
import type { LearnAdviceAction, LearnPeriodDays, StudySession } from '../../utils/learnTypes';
import { resolveUiLanguage } from '../../utils/uiText';
import type { AppLocaleId } from '../../types';
import type { LearnLlmPrepareResult } from '../../utils/learnLlm';
import { LearnStrengthChart } from './LearnStrengthChart';

export type LearnHomeActions = {
  onOpenLadder: () => void;
  onOpenReport: () => void;
  onMistakeDrill: (session?: StudySession) => void;
  onOpenSession: (session: StudySession) => void;
  onLessons: () => void;
  onTsumego: () => void;
  onAnalyzeMore: () => void;
  onOpenLibrary: () => void;
  prepareEngineForLlm: () => Promise<LearnLlmPrepareResult> | LearnLlmPrepareResult;
};

interface LearnHomeProps extends LearnHomeActions {
  open: boolean;
  onClose: () => void;
  appLocale?: AppLocaleId;
}

function resultDot(result: StudySession['result']): string {
  if (result === 'win') return 'bg-emerald-500';
  if (result === 'loss') return 'bg-rose-500';
  if (result === 'draw') return 'bg-amber-500';
  return 'bg-[var(--ui-border)]';
}

function formatWhen(ts: number, isZh: boolean): string {
  try {
    return new Date(ts).toLocaleDateString(isZh ? 'zh-TW' : 'en', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const LearnHome: React.FC<LearnHomeProps> = ({
  open,
  onClose,
  appLocale = 'zh-TW',
  onOpenLadder,
  onOpenReport,
  onMistakeDrill,
  onOpenSession,
  onLessons,
  onTsumego,
  onAnalyzeMore,
  onOpenLibrary,
  prepareEngineForLlm,
}) => {
  const isZh = resolveUiLanguage(appLocale) === 'zh-TW';
  const panelRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  useEscapeToClose(onClose, open);

  const hydrate = useLearnStore((s) => s.hydrate);
  const ready = useLearnStore((s) => s.ready);
  const periodDays = useLearnStore((s) => s.periodDays);
  const setPeriodDays = useLearnStore((s) => s.setPeriodDays);
  const refreshSummary = useLearnStore((s) => s.refreshSummary);
  const generateLlmSummary = useLearnStore((s) => s.generateLlmSummary);
  const llmBusy = useLearnStore((s) => s.llmBusy);
  const llmError = useLearnStore((s) => s.llmError);
  const getDashboard = useLearnStore((s) => s.getDashboard);
  const ladder = useTournamentStore((s) => s.ladder);

  React.useEffect(() => {
    if (!open) return;
    void hydrate().then(() => refreshSummary(isZh ? 'zh-TW' : 'en'));
  }, [open, hydrate, refreshSummary, isZh]);

  React.useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
  }, [open]);

  if (!open) return null;

  const dashboard = getDashboard(
    ladder
      ? {
          currentKyu: ladder.currentKyu,
          wins: ladder.wins,
          losses: ladder.losses,
          streak: ladder.streak,
        }
      : null,
  );
  const m = dashboard.period;
  const weakPhase = isZh
    ? phaseLabelZh(m.dominantWeakPhase)
    : phaseLabelEn(m.dominantWeakPhase);

  const runAction = (action: LearnAdviceAction) => {
    const session = action.sessionId
      ? dashboard.recentSessions.find((s) => s.id === action.sessionId)
      : undefined;
    switch (action.id) {
      case 'open-ladder':
        onClose();
        onOpenLadder();
        break;
      case 'mistake-drill':
        onClose();
        onMistakeDrill(session);
        break;
      case 'open-report':
        onClose();
        onOpenReport();
        break;
      case 'open-session':
        if (session) {
          onClose();
          onOpenSession(session);
        }
        break;
      case 'lessons':
        onClose();
        onLessons();
        break;
      case 'tsumego':
        onClose();
        onTsumego();
        break;
      case 'analyze-more':
        onClose();
        onAnalyzeMore();
        break;
      default:
        break;
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="learn-title" data-learn-home="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="absolute inset-0 flex flex-col ui-panel mobile-safe-inset mobile-safe-area-bottom overflow-hidden sm:inset-y-0 sm:left-0 sm:right-auto sm:w-[min(100vw,28rem)] sm:border-r"
      >
        <header
          className="flex items-start justify-between gap-3 border-b border-[var(--ui-border)] px-3 pb-3"
          style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="min-w-0">
            <h2 id="learn-title" className="text-lg font-semibold">
              {isZh ? '學習模式' : 'Learning'}
            </h2>
            <p className="mt-0.5 text-xs ui-text-faint">
              {isZh ? '棋力軌跡、勝負與建議' : 'Strength, results, and advice'}
            </p>
          </div>
          <button
            type="button"
            ref={closeRef}
            className="ui-control grid shrink-0 place-items-center rounded-lg ui-text-muted hover:bg-[var(--ui-surface-2)]"
            onClick={onClose}
            aria-label={isZh ? '關閉學習模式' : 'Close learning'}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
          {!ready && (
            <p className="text-sm ui-text-muted">{isZh ? '載入學習紀錄…' : 'Loading study data…'}</p>
          )}
              <section className="grid grid-cols-2 gap-2" data-learn-strength="true">
                <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2">
                  <div className="text-[0.6875rem] uppercase tracking-wide ui-text-faint">
                    {isZh ? '天梯棋力' : 'Ladder'}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums">
                    {formatKyuEstimate(dashboard.currentKyu)}
                  </div>
                  <div className="text-[0.6875rem] ui-text-faint">
                    {dashboard.ladderWins}W–{dashboard.ladderLosses}L
                    {dashboard.ladderStreak > 0 ? ` · ${dashboard.ladderStreak} streak` : ''}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2">
                  <div className="text-[0.6875rem] uppercase tracking-wide ui-text-faint">
                    {isZh ? '複盤指數' : 'Study score'}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums">
                    {formatStudyScore(dashboard.currentStudyScore)}
                  </div>
                  <div className="text-[0.6875rem] ui-text-faint">
                    {m.studyScoreDelta === null
                      ? isZh
                        ? '較上期 —'
                        : 'vs prior —'
                      : `${m.studyScoreDelta >= 0 ? '↑' : '↓'} ${Math.abs(m.studyScoreDelta).toFixed(1)}`}
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wide ui-text-faint">
                    {isZh ? '時段' : 'Period'}
                  </div>
                  <div className="flex gap-1" role="group" aria-label={isZh ? '統計時段' : 'Stats period'}>
                    {LEARN_PERIOD_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        aria-pressed={periodDays === days}
                        onClick={() => {
                          setPeriodDays(days as LearnPeriodDays);
                          void refreshSummary(isZh ? 'zh-TW' : 'en');
                        }}
                        className={[
                          'min-h-8 rounded px-2.5 text-xs font-medium border',
                          periodDays === days
                            ? 'bg-[var(--ui-accent)] text-white border-transparent'
                            : 'bg-[var(--ui-surface-2)] border-[var(--ui-border)]',
                        ].join(' ')}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>
                <LearnStrengthChart snapshots={dashboard.snapshots} isZh={isZh} />
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-md border border-[var(--ui-border)] px-2 py-1.5">
                    <div className="ui-text-faint">{isZh ? '局數' : 'Games'}</div>
                    <div className="font-semibold tabular-nums">{m.games}</div>
                  </div>
                  <div className="rounded-md border border-[var(--ui-border)] px-2 py-1.5">
                    <div className="ui-text-faint">{isZh ? '勝率' : 'Win%'}</div>
                    <div className="font-semibold tabular-nums">
                      {m.winRate === null ? '—' : `${Math.round(m.winRate * 100)}%`}
                    </div>
                  </div>
                  <div className="rounded-md border border-[var(--ui-border)] px-2 py-1.5">
                    <div className="ui-text-faint">{isZh ? '弱點' : 'Weak'}</div>
                    <div className="font-semibold truncate">{m.dominantWeakPhase ? weakPhase : '—'}</div>
                  </div>
                </div>
              </section>

              <section data-learn-recent="true">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wide ui-text-faint">
                    {isZh ? '近期對局' : 'Recent games'}
                  </div>
                  <button type="button" className="text-xs text-[var(--ui-accent)]" onClick={() => { onClose(); onOpenLibrary(); }}>
                    {isZh ? '棋譜庫' : 'Library'}
                  </button>
                </div>
                {dashboard.recentSessions.length === 0 ? (
                  <p className="text-sm ui-text-muted">
                    {isZh ? '尚無紀錄。打完天梯或加入複盤對局後會出現在此。' : 'No sessions yet. Ladder and reviewed games show up here.'}
                  </p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {dashboard.recentSessions.slice(0, 6).map((session) => (
                      <div
                        key={session.id}
                        className="min-w-[9.5rem] shrink-0 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2.5"
                      >
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className={`h-2 w-2 rounded-full ${resultDot(session.result)}`} aria-hidden="true" />
                          <span className="truncate font-medium">{session.opponentLabel}</span>
                        </div>
                        <div className="mt-1 text-[0.6875rem] ui-text-faint">
                          {formatWhen(session.playedAt, isZh)} · {session.boardSize}路
                          {typeof session.studyScore === 'number' ? ` · ${Math.round(session.studyScore)}` : ''}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="rounded border border-[var(--ui-border)] px-1.5 py-0.5 text-[0.6875rem] hover:bg-[var(--ui-surface-2)]"
                            onClick={() => { onClose(); onOpenSession(session); }}
                          >
                            {isZh ? '開啟' : 'Open'}
                          </button>
                          <button
                            type="button"
                            className="rounded border border-[var(--ui-border)] px-1.5 py-0.5 text-[0.6875rem] hover:bg-[var(--ui-surface-2)]"
                            onClick={() => { onClose(); onOpenReport(); }}
                          >
                            {isZh ? '報告' : 'Report'}
                          </button>
                          <button
                            type="button"
                            className="rounded border border-[var(--ui-border)] px-1.5 py-0.5 text-[0.6875rem] hover:bg-[var(--ui-surface-2)]"
                            onClick={() => { onClose(); onMistakeDrill(session); }}
                          >
                            {isZh ? '惡手' : 'Drill'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3" data-learn-summary="true">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <FaChartLine aria-hidden="true" />
                    {dashboard.summary.title}
                  </div>
                  <span className="text-[0.6875rem] ui-text-faint">
                    {dashboard.summary.kind === 'llm' ? (isZh ? '本機 LLM' : 'On-device LLM') : (isZh ? '結構化' : 'Structured')}
                  </span>
                </div>
                <div className="space-y-2 text-sm text-[var(--ui-text)]">
                  {dashboard.summary.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                {llmError && (
                  <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{llmError}</p>
                )}
                <button
                  type="button"
                  disabled={llmBusy}
                  className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] px-3 text-sm hover:bg-[var(--ui-surface-2)] disabled:opacity-60"
                  onClick={() => {
                    void generateLlmSummary({
                      lang: isZh ? 'zh-TW' : 'en',
                      prepareEngine: prepareEngineForLlm,
                    });
                  }}
                >
                  <FaMagic aria-hidden="true" />
                  {llmBusy
                    ? isZh
                      ? '產生敘事中…'
                      : 'Generating…'
                    : isZh
                      ? '以本機模型產生敘事摘要'
                      : 'Generate on-device narrative'}
                </button>
              </section>

              <section data-learn-advice="true">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide ui-text-faint">
                  {isZh ? '建議下一步' : 'Next steps'}
                </div>
                <div className="space-y-2">
                  {dashboard.summary.actions.map((action) => (
                    <button
                      key={`${action.id}-${action.sessionId ?? ''}`}
                      type="button"
                      onClick={() => runAction(action)}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-panel)] px-3 text-left text-sm hover:bg-[var(--ui-surface-2)]"
                    >
                      {action.id === 'open-ladder' && <FaTrophy className="shrink-0 ui-text-muted" aria-hidden="true" />}
                      {action.id === 'mistake-drill' && <FaRedo className="shrink-0 ui-text-muted" aria-hidden="true" />}
                      {action.id === 'lessons' && <FaGraduationCap className="shrink-0 ui-text-muted" aria-hidden="true" />}
                      {action.id === 'tsumego' && <FaPuzzlePiece className="shrink-0 ui-text-muted" aria-hidden="true" />}
                      {(action.id === 'open-report' || action.id === 'analyze-more' || action.id === 'open-session') && (
                        <FaBookOpen className="shrink-0 ui-text-muted" aria-hidden="true" />
                      )}
                      {action.label}
                    </button>
                  ))}
                </div>
              </section>
        </div>
      </div>
    </div>
  );
};
