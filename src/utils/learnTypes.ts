import type { BoardSize, Player } from '../types';
import type { GameReportPhase } from './gameReport';

export type LearnPeriodDays = 7 | 30 | 90;

export type StudySessionResult = 'win' | 'loss' | 'draw' | 'unknown';

export type StudySessionSource = 'ladder' | 'gauntlet' | 'library' | 'manual' | 'ogs';

export type StudySessionTag = 'mine' | 'observe' | 'ladder' | 'gauntlet' | 'reviewed';

export type StrengthSnapshotSource = 'ladder' | 'report';

/** 單次對局寫入學習紀錄。 */
export type StudySession = {
  id: string;
  gameId: string;
  libraryFileId?: string;
  playedAt: number;
  result: StudySessionResult;
  opponentLabel: string;
  boardSize: BoardSize;
  userColor?: Player;
  source: StudySessionSource;
  tags: StudySessionTag[];
  /** 0–100 複盤棋力指數；缺分析時可為 undefined。 */
  studyScore?: number;
  /** 由 Study Score 或天梯推得的粗段位（kyu 數字，越大越弱）。 */
  kyuEstimate?: number;
  meanPtLoss?: number;
  weakPhase?: GameReportPhase;
  reportSummary?: string;
};

/** 棋力時間點（曲線用）。 */
export type StrengthSnapshot = {
  id: string;
  at: number;
  source: StrengthSnapshotSource;
  kyuEstimate?: number;
  studyScore?: number;
  gameId?: string;
  sessionId?: string;
};

export type LearnAdviceActionId =
  | 'open-ladder'
  | 'mistake-drill'
  | 'open-report'
  | 'open-session'
  | 'lessons'
  | 'tsumego'
  | 'analyze-more';

export type LearnAdviceAction = {
  id: LearnAdviceActionId;
  label: string;
  sessionId?: string;
  libraryFileId?: string;
};

export type LearnPeriodMetrics = {
  days: LearnPeriodDays;
  from: number;
  to: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number | null;
  avgStudyScore: number | null;
  studyScoreDelta: number | null;
  avgMeanPtLoss: number | null;
  dominantWeakPhase: GameReportPhase | null;
  latestKyuEstimate: number | null;
  kyuDelta: number | null;
  streak: number;
};

export type LearnCoachSummary = {
  kind: 'rule' | 'llm';
  period: LearnPeriodDays;
  title: string;
  paragraphs: string[];
  actions: LearnAdviceAction[];
  generatedAt: number;
  /** LLM 失敗時保留規則版內容供降級顯示。 */
  fallbackParagraphs?: string[];
};

export type PeriodSummaryCache = {
  id: string;
  period: LearnPeriodDays;
  metrics: LearnPeriodMetrics;
  ruleSummary: LearnCoachSummary;
  llmSummary?: LearnCoachSummary;
  updatedAt: number;
};

export type LearnDashboardModel = {
  currentKyu: number | null;
  currentStudyScore: number | null;
  ladderWins: number;
  ladderLosses: number;
  ladderStreak: number;
  period: LearnPeriodMetrics;
  recentSessions: StudySession[];
  snapshots: StrengthSnapshot[];
  summary: LearnCoachSummary;
};
