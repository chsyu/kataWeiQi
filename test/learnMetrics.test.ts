import { describe, expect, it } from 'vitest';
import {
  aggregatePeriodMetrics,
  buildLearnDashboard,
  computeStudyScore,
  studyScoreToKyuEstimate,
} from '../src/utils/learnMetrics';
import { buildRuleCoachSummary } from '../src/utils/learnCoach';
import { generateLearnNarrative, resetLearnLlmStateForTests } from '../src/utils/learnLlm';
import type { StudySession } from '../src/utils/learnTypes';

const baseSession = (overrides: Partial<StudySession>): StudySession => ({
  id: overrides.id ?? 's1',
  gameId: overrides.gameId ?? 'g1',
  playedAt: overrides.playedAt ?? Date.now(),
  result: overrides.result ?? 'win',
  opponentLabel: overrides.opponentLabel ?? 'AI 10k',
  boardSize: overrides.boardSize ?? 19,
  source: overrides.source ?? 'ladder',
  tags: overrides.tags ?? ['mine', 'ladder'],
  studyScore: overrides.studyScore,
  kyuEstimate: overrides.kyuEstimate,
  meanPtLoss: overrides.meanPtLoss,
  weakPhase: overrides.weakPhase,
  libraryFileId: overrides.libraryFileId,
  userColor: overrides.userColor,
  reportSummary: overrides.reportSummary,
});

describe('learnMetrics', () => {
  it('maps report stats into a bounded study score and kyu band', () => {
    const score = computeStudyScore({
      numMoves: 40,
      accuracy: 70,
      policyAccuracy: 65,
      meanPtLoss: 2,
    });
    expect(score).toBeGreaterThan(40);
    expect(score).toBeLessThanOrEqual(100);
    expect(studyScoreToKyuEstimate(score!)).toBeLessThan(20);
    expect(studyScoreToKyuEstimate(100)).toBeLessThanOrEqual(5);
  });

  it('aggregates wins, weak phase, and streak for a period window', () => {
    const now = Date.UTC(2026, 5, 15);
    const sessions = [
      baseSession({
        id: 'a',
        playedAt: now - 1 * 24 * 60 * 60 * 1000,
        result: 'win',
        studyScore: 60,
        kyuEstimate: 12,
        weakPhase: 'middleGame',
        meanPtLoss: 3,
      }),
      baseSession({
        id: 'b',
        playedAt: now - 2 * 24 * 60 * 60 * 1000,
        result: 'win',
        studyScore: 55,
        kyuEstimate: 13,
        weakPhase: 'middleGame',
        meanPtLoss: 4,
      }),
      baseSession({
        id: 'c',
        playedAt: now - 40 * 24 * 60 * 60 * 1000,
        result: 'loss',
        studyScore: 40,
        kyuEstimate: 15,
      }),
    ];
    const metrics = aggregatePeriodMetrics(sessions, 7, now);
    expect(metrics.games).toBe(2);
    expect(metrics.wins).toBe(2);
    expect(metrics.winRate).toBe(1);
    expect(metrics.streak).toBe(2);
    expect(metrics.dominantWeakPhase).toBe('middleGame');
    expect(metrics.avgStudyScore).toBeCloseTo(57.5);
  });

  it('builds a dashboard model with rule coach summary', () => {
    const sessions = [
      baseSession({
        id: 'a',
        result: 'loss',
        studyScore: 42,
        kyuEstimate: 14,
        weakPhase: 'opening',
      }),
    ];
    const metrics = aggregatePeriodMetrics(sessions, 30);
    const summary = buildRuleCoachSummary({ metrics, recentSessions: sessions, lang: 'zh-TW' });
    expect(summary.kind).toBe('rule');
    expect(summary.paragraphs.length).toBeGreaterThan(0);
    expect(summary.actions.length).toBeGreaterThan(0);

    const dashboard = buildLearnDashboard({
      sessions,
      snapshots: [{ id: 'snap', at: Date.now(), source: 'report', studyScore: 42, kyuEstimate: 14 }],
      ladder: { currentKyu: 12, wins: 3, losses: 1, streak: 2 },
      days: 30,
      summary,
    });
    expect(dashboard.currentKyu).toBe(12);
    expect(dashboard.ladderWins).toBe(3);
    expect(dashboard.recentSessions).toHaveLength(1);
  });
});

describe('learnLlm', () => {
  it('falls back to rule coach when the local model fails', async () => {
    resetLearnLlmStateForTests();
    const sessions = [baseSession({ studyScore: 50, kyuEstimate: 12 })];
    const metrics = aggregatePeriodMetrics(sessions, 30);
    const result = await generateLearnNarrative({
      metrics,
      recentSessions: sessions,
      lang: 'zh-TW',
      prepareEngine: () => ({ ok: true, releasedEngine: true }),
      generateText: async () => {
        throw new Error('model missing');
      },
    });
    expect(result.usedLlm).toBe(false);
    expect(result.summary.paragraphs.some((p) => p.includes('本機敘事摘要不可用'))).toBe(true);
  });

  it('parses successful on-device narrative into llm summary', async () => {
    resetLearnLlmStateForTests();
    const sessions = [baseSession({ studyScore: 66, kyuEstimate: 10, weakPhase: 'endgame' })];
    const metrics = aggregatePeriodMetrics(sessions, 7);
    const result = await generateLearnNarrative({
      metrics,
      recentSessions: sessions,
      lang: 'zh-TW',
      generateText: async () => '進步穩定。\n官子偏弱。\n建議多練死活。',
    });
    expect(result.usedLlm).toBe(true);
    expect(result.summary.kind).toBe('llm');
    expect(result.summary.paragraphs).toEqual(['進步穩定。', '官子偏弱。', '建議多練死活。']);
  });
});
