import { createWithEqualityFn as create } from 'zustand/traditional';
import {
  buildRuleCoachSummary,
} from '../utils/learnCoach';
import {
  createLearnId,
  getPeriodSummary,
  listStrengthSnapshots,
  listStudySessions,
  putPeriodSummary,
  putStrengthSnapshot,
  putStudySession,
} from '../utils/learnDb';
import { generateLearnNarrative } from '../utils/learnLlm';
import {
  aggregatePeriodMetrics,
  buildLearnDashboard,
  computeStudyScore,
  studyScoreToKyuEstimate,
} from '../utils/learnMetrics';
import type {
  LearnCoachSummary,
  LearnDashboardModel,
  LearnPeriodDays,
  StrengthSnapshot,
  StudySession,
  StudySessionResult,
  StudySessionSource,
  StudySessionTag,
} from '../utils/learnTypes';
import type { BoardSize, Player } from '../types';
import type { GameReportPhase, PlayerReportStats } from '../utils/gameReport';
import type { UiLanguage } from '../utils/uiText';
import type { LearnLlmPrepareResult } from '../utils/learnLlm';

interface LearnStore {
  ready: boolean;
  loading: boolean;
  llmBusy: boolean;
  llmError: string | null;
  periodDays: LearnPeriodDays;
  sessions: StudySession[];
  snapshots: StrengthSnapshot[];
  summaryByPeriod: Partial<Record<LearnPeriodDays, LearnCoachSummary>>;
  hydrate: () => Promise<void>;
  setPeriodDays: (days: LearnPeriodDays) => void;
  recordLadderGame: (args: {
    result: StudySessionResult;
    kyu: number;
    boardSize: BoardSize;
    userColor: Player;
    opponentLabel?: string;
    gameId?: string;
    source?: Extract<StudySessionSource, 'ladder' | 'gauntlet'>;
  }) => Promise<StudySession>;
  recordReviewedGame: (args: {
    gameId: string;
    libraryFileId?: string;
    playedAt?: number;
    result?: StudySessionResult;
    opponentLabel: string;
    boardSize: BoardSize;
    userColor?: Player;
    source?: StudySessionSource;
    tags?: StudySessionTag[];
    stats?: PlayerReportStats | null;
    weakPhase?: GameReportPhase;
    reportSummary?: string;
  }) => Promise<StudySession>;
  refreshSummary: (lang?: UiLanguage) => Promise<LearnCoachSummary>;
  generateLlmSummary: (args: {
    lang?: UiLanguage;
    prepareEngine?: () => Promise<LearnLlmPrepareResult> | LearnLlmPrepareResult;
    generateText?: (prompt: string) => Promise<string>;
  }) => Promise<LearnCoachSummary>;
  getDashboard: (ladder: {
    currentKyu: number;
    wins: number;
    losses: number;
    streak: number;
  } | null) => LearnDashboardModel;
}

function cacheSummary(
  set: (partial: Partial<LearnStore> | ((s: LearnStore) => Partial<LearnStore>)) => void,
  get: () => LearnStore,
  summary: LearnCoachSummary,
): void {
  set({
    summaryByPeriod: {
      ...get().summaryByPeriod,
      [summary.period]: summary,
    },
  });
}

export const useLearnStore = create<LearnStore>((set, get) => ({
  ready: false,
  loading: false,
  llmBusy: false,
  llmError: null,
  periodDays: 30,
  sessions: [],
  snapshots: [],
  summaryByPeriod: {},

  hydrate: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const [sessions, snapshots] = await Promise.all([
        listStudySessions(300),
        listStrengthSnapshots(300),
      ]);
      const summaryByPeriod: Partial<Record<LearnPeriodDays, LearnCoachSummary>> = {};
      for (const days of [7, 30, 90] as LearnPeriodDays[]) {
        const cached = await getPeriodSummary(days);
        if (cached?.llmSummary) summaryByPeriod[days] = cached.llmSummary;
        else if (cached?.ruleSummary) summaryByPeriod[days] = cached.ruleSummary;
      }
      set({ sessions, snapshots, summaryByPeriod, ready: true, loading: false });
    } catch {
      set({ ready: true, loading: false });
    }
  },

  setPeriodDays: (days) => set({ periodDays: days }),

  recordLadderGame: async ({ result, kyu, boardSize, userColor, opponentLabel, gameId, source = 'ladder' }) => {
    const playedAt = Date.now();
    const session: StudySession = {
      id: createLearnId('session'),
      gameId: gameId ?? `${source}_${playedAt}`,
      playedAt,
      result,
      opponentLabel: opponentLabel ?? `AI ${kyu}k`,
      boardSize,
      userColor,
      source,
      tags: ['mine', source],
      kyuEstimate: kyu,
    };
    const snapshot: StrengthSnapshot = {
      id: createLearnId('snap'),
      at: playedAt,
      source: 'ladder',
      kyuEstimate: kyu,
      gameId: session.gameId,
      sessionId: session.id,
    };
    await putStudySession(session);
    await putStrengthSnapshot(snapshot);
    set({
      sessions: [session, ...get().sessions.filter((s) => s.id !== session.id)].slice(0, 300),
      snapshots: [...get().snapshots.filter((s) => s.id !== snapshot.id), snapshot]
        .sort((a, b) => a.at - b.at)
        .slice(-300),
    });
    return session;
  },

  recordReviewedGame: async (args) => {
    const studyScore = computeStudyScore(args.stats);
    const kyuEstimate =
      typeof studyScore === 'number' ? studyScoreToKyuEstimate(studyScore) : undefined;
    const playedAt = args.playedAt ?? Date.now();
    const session: StudySession = {
      id: createLearnId('session'),
      gameId: args.gameId,
      libraryFileId: args.libraryFileId,
      playedAt,
      result: args.result ?? 'unknown',
      opponentLabel: args.opponentLabel,
      boardSize: args.boardSize,
      userColor: args.userColor,
      source: args.source ?? 'manual',
      tags: args.tags ?? ['mine', 'reviewed'],
      studyScore: studyScore ?? undefined,
      kyuEstimate,
      meanPtLoss: args.stats?.meanPtLoss,
      weakPhase: args.weakPhase,
      reportSummary: args.reportSummary,
    };
    await putStudySession(session);
    let snapshots = get().snapshots;
    if (typeof studyScore === 'number') {
      const snapshot: StrengthSnapshot = {
        id: createLearnId('snap'),
        at: playedAt,
        source: 'report',
        studyScore,
        kyuEstimate,
        gameId: session.gameId,
        sessionId: session.id,
      };
      await putStrengthSnapshot(snapshot);
      snapshots = [...snapshots.filter((s) => s.id !== snapshot.id), snapshot]
        .sort((a, b) => a.at - b.at)
        .slice(-300);
    }
    set({
      sessions: [session, ...get().sessions.filter((s) => s.gameId !== session.gameId)].slice(0, 300),
      snapshots,
    });
    return session;
  },

  refreshSummary: async (lang = 'zh-TW') => {
    const { periodDays, sessions } = get();
    const metrics = aggregatePeriodMetrics(sessions, periodDays);
    const summary = buildRuleCoachSummary({
      metrics,
      recentSessions: sessions,
      lang,
    });
    cacheSummary(set, get, summary);
    await putPeriodSummary({
      id: `period_${periodDays}`,
      period: periodDays,
      metrics,
      ruleSummary: summary,
      llmSummary: get().summaryByPeriod[periodDays]?.kind === 'llm'
        ? get().summaryByPeriod[periodDays]
        : undefined,
      updatedAt: Date.now(),
    });
    return summary;
  },

  generateLlmSummary: async ({ lang = 'zh-TW', prepareEngine, generateText }) => {
    set({ llmBusy: true, llmError: null });
    try {
      const { periodDays, sessions } = get();
      const metrics = aggregatePeriodMetrics(sessions, periodDays);
      const result = await generateLearnNarrative({
        metrics,
        recentSessions: sessions,
        lang,
        prepareEngine,
        generateText,
      });
      cacheSummary(set, get, result.summary);
      await putPeriodSummary({
        id: `period_${periodDays}`,
        period: periodDays,
        metrics,
        ruleSummary: buildRuleCoachSummary({ metrics, recentSessions: sessions, lang }),
        llmSummary: result.usedLlm ? result.summary : undefined,
        updatedAt: Date.now(),
      });
      set({ llmBusy: false, llmError: result.error ?? null });
      return result.summary;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'LLM failed';
      set({ llmBusy: false, llmError: message });
      return get().refreshSummary(lang);
    }
  },

  getDashboard: (ladder) => {
    const state = get();
    const summary =
      state.summaryByPeriod[state.periodDays] ??
      buildRuleCoachSummary({
        metrics: aggregatePeriodMetrics(state.sessions, state.periodDays),
        recentSessions: state.sessions,
      });
    return buildLearnDashboard({
      sessions: state.sessions,
      snapshots: state.snapshots,
      ladder,
      days: state.periodDays,
      summary,
    });
  },
}));
