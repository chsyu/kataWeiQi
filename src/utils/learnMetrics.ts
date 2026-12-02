import type { Player } from '../types';
import type { GameReportPhase, PlayerReportStats } from './gameReport';
import { formatKyuRank } from './tournament';
import type {
  LearnDashboardModel,
  LearnPeriodDays,
  LearnPeriodMetrics,
  StrengthSnapshot,
  StudySession,
  StudySessionResult,
} from './learnTypes';

export type LearnLadderSummary = {
  currentKyu: number;
  wins: number;
  losses: number;
  streak: number;
} | null;

export const LEARN_PERIOD_OPTIONS: LearnPeriodDays[] = [7, 30, 90];

const DAY_MS = 24 * 60 * 60 * 1000;

/** 由複盤統計轉成 0–100 Study Score。 */
export function computeStudyScore(stats: PlayerReportStats | null | undefined): number | null {
  if (!stats || stats.numMoves <= 0) return null;
  const accuracy = typeof stats.accuracy === 'number' ? stats.accuracy : null;
  const policy = typeof stats.policyAccuracy === 'number' ? stats.policyAccuracy : accuracy;
  const meanLoss = typeof stats.meanPtLoss === 'number' ? stats.meanPtLoss : null;
  if (accuracy === null && policy === null && meanLoss === null) return null;

  const accuracyPart = (accuracy ?? policy ?? 50) * 0.5;
  const policyPart = (policy ?? accuracy ?? 50) * 0.2;
  const lossPart = meanLoss === null ? 15 : Math.max(0, 100 - Math.min(meanLoss * 12, 100)) * 0.3;
  return Math.round(Math.min(100, Math.max(0, accuracyPart + policyPart + lossPart)));
}

/** Study Score → 粗 kyu 估計（分數越高越強 → kyu 數字越小）。 */
export function studyScoreToKyuEstimate(score: number): number {
  const clamped = Math.min(100, Math.max(0, score));
  return Math.round((20 - (clamped / 100) * 15) * 10) / 10;
}

export function formatStudyScore(score: number | null | undefined): string {
  if (typeof score !== 'number' || !Number.isFinite(score)) return '—';
  return `${Math.round(score)}`;
}

export function formatKyuEstimate(kyu: number | null | undefined): string {
  if (typeof kyu !== 'number' || !Number.isFinite(kyu)) return '—';
  return formatKyuRank(kyu);
}

export function resultFromWinner(winner: Player | null, userColor: Player): StudySessionResult {
  if (!winner) return 'unknown';
  return winner === userColor ? 'win' : 'loss';
}

export function parseSgfResultForUser(
  re: string | null | undefined,
  userColor?: Player,
): StudySessionResult {
  if (!re) return 'unknown';
  const trimmed = re.trim().toUpperCase();
  if (trimmed === '0' || trimmed === 'DRAW' || trimmed === 'VOID') return 'draw';
  if (!userColor) {
    if (trimmed.startsWith('B+') || trimmed.startsWith('W+')) return 'unknown';
    return 'unknown';
  }
  if (trimmed.startsWith('B+')) return userColor === 'black' ? 'win' : 'loss';
  if (trimmed.startsWith('W+')) return userColor === 'white' ? 'win' : 'loss';
  return 'unknown';
}

function currentStreak(sessions: StudySession[]): number {
  let streak = 0;
  for (const session of sessions) {
    if (session.result === 'win') streak += 1;
    else if (session.result === 'loss' || session.result === 'draw') break;
  }
  return streak;
}

function dominantWeakPhase(sessions: StudySession[]): GameReportPhase | null {
  const counts: Record<GameReportPhase, number> = {
    opening: 0,
    middleGame: 0,
    endgame: 0,
  };
  for (const session of sessions) {
    if (session.weakPhase) counts[session.weakPhase] += 1;
  }
  let best: GameReportPhase | null = null;
  let bestCount = 0;
  (Object.keys(counts) as GameReportPhase[]).forEach((phase) => {
    if (counts[phase] > bestCount) {
      best = phase;
      bestCount = counts[phase];
    }
  });
  return bestCount > 0 ? best : null;
}

export function aggregatePeriodMetrics(
  sessions: StudySession[],
  days: LearnPeriodDays,
  now = Date.now(),
): LearnPeriodMetrics {
  const from = now - days * DAY_MS;
  const inPeriod = sessions
    .filter((session) => session.playedAt >= from && session.playedAt <= now)
    .sort((a, b) => b.playedAt - a.playedAt);

  const previous = sessions
    .filter((session) => session.playedAt >= from - days * DAY_MS && session.playedAt < from)
    .sort((a, b) => b.playedAt - a.playedAt);

  const wins = inPeriod.filter((s) => s.result === 'win').length;
  const losses = inPeriod.filter((s) => s.result === 'loss').length;
  const draws = inPeriod.filter((s) => s.result === 'draw').length;
  const decided = wins + losses;
  const scores = inPeriod.map((s) => s.studyScore).filter((v): v is number => typeof v === 'number');
  const prevScores = previous.map((s) => s.studyScore).filter((v): v is number => typeof v === 'number');
  const avgStudyScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const prevAvg = prevScores.length ? prevScores.reduce((a, b) => a + b, 0) / prevScores.length : null;
  const lossesPts = inPeriod.map((s) => s.meanPtLoss).filter((v): v is number => typeof v === 'number');
  const kyus = inPeriod.map((s) => s.kyuEstimate).filter((v): v is number => typeof v === 'number');
  const prevKyus = previous.map((s) => s.kyuEstimate).filter((v): v is number => typeof v === 'number');
  const latestKyuEstimate = kyus[0] ?? null;
  const prevLatestKyu = prevKyus[0] ?? null;

  return {
    days,
    from,
    to: now,
    games: inPeriod.length,
    wins,
    losses,
    draws,
    winRate: decided > 0 ? wins / decided : null,
    avgStudyScore,
    studyScoreDelta:
      avgStudyScore !== null && prevAvg !== null ? avgStudyScore - prevAvg : null,
    avgMeanPtLoss: lossesPts.length ? lossesPts.reduce((a, b) => a + b, 0) / lossesPts.length : null,
    dominantWeakPhase: dominantWeakPhase(inPeriod),
    latestKyuEstimate,
    // kyu 數字下降 = 變強，對外顯示「變強為正」時在 UI 反號；此處保留原始差值。
    kyuDelta:
      latestKyuEstimate !== null && prevLatestKyu !== null
        ? latestKyuEstimate - prevLatestKyu
        : null,
    streak: currentStreak(inPeriod),
  };
}

export function snapshotsForPeriod(
  snapshots: StrengthSnapshot[],
  days: LearnPeriodDays,
  now = Date.now(),
): StrengthSnapshot[] {
  const from = now - days * DAY_MS;
  return snapshots.filter((snap) => snap.at >= from && snap.at <= now);
}

export function buildLearnDashboard(args: {
  sessions: StudySession[];
  snapshots: StrengthSnapshot[];
  ladder: LearnLadderSummary;
  days: LearnPeriodDays;
  summary: LearnDashboardModel['summary'];
  now?: number;
}): LearnDashboardModel {
  const now = args.now ?? Date.now();
  const period = aggregatePeriodMetrics(args.sessions, args.days, now);
  const scored = args.sessions
    .filter((s) => typeof s.studyScore === 'number')
    .sort((a, b) => b.playedAt - a.playedAt);
  return {
    currentKyu: args.ladder?.currentKyu ?? period.latestKyuEstimate,
    currentStudyScore: scored[0]?.studyScore ?? period.avgStudyScore,
    ladderWins: args.ladder?.wins ?? 0,
    ladderLosses: args.ladder?.losses ?? 0,
    ladderStreak: args.ladder?.streak ?? 0,
    period,
    recentSessions: args.sessions.slice(0, 8),
    snapshots: snapshotsForPeriod(args.snapshots, args.days, now),
    summary: args.summary,
  };
}

export function phaseLabelZh(phase: GameReportPhase | null): string {
  if (phase === 'opening') return '佈局';
  if (phase === 'middleGame') return '中盤';
  if (phase === 'endgame') return '官子';
  return '整體';
}

export function phaseLabelEn(phase: GameReportPhase | null): string {
  if (phase === 'opening') return 'opening';
  if (phase === 'middleGame') return 'middle game';
  if (phase === 'endgame') return 'endgame';
  return 'overall';
}
