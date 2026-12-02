import type { UiLanguage } from './uiText';
import {
  formatKyuEstimate,
  formatStudyScore,
  phaseLabelEn,
  phaseLabelZh,
} from './learnMetrics';
import type {
  LearnAdviceAction,
  LearnCoachSummary,
  LearnPeriodDays,
  LearnPeriodMetrics,
  StudySession,
} from './learnTypes';

function periodLabel(days: LearnPeriodDays, lang: UiLanguage): string {
  if (lang === 'en') return `last ${days} days`;
  return `近 ${days} 日`;
}

function winRateText(rate: number | null, lang: UiLanguage): string {
  if (rate === null) return lang === 'en' ? 'no decided games' : '尚無勝負對局';
  const pct = Math.round(rate * 100);
  return lang === 'en' ? `${pct}% win rate` : `勝率 ${pct}%`;
}

function pickActions(
  metrics: LearnPeriodMetrics,
  recent: StudySession[],
  lang: UiLanguage,
): LearnAdviceAction[] {
  const actions: LearnAdviceAction[] = [];
  const worst = recent
    .filter((s) => typeof s.meanPtLoss === 'number')
    .sort((a, b) => (b.meanPtLoss ?? 0) - (a.meanPtLoss ?? 0))[0];

  if (metrics.games < 3) {
    actions.push({
      id: 'open-ladder',
      label: lang === 'en' ? 'Play a ladder game' : '打一盤天梯',
    });
  } else if ((metrics.winRate ?? 0.5) < 0.4) {
    actions.push({
      id: 'open-ladder',
      label: lang === 'en' ? 'Retry ladder at current rank' : '以目前段位再打天梯',
    });
  }

  if (worst?.libraryFileId || worst?.id) {
    actions.push({
      id: 'mistake-drill',
      label: lang === 'en' ? 'Drill this week’s blunders' : '複習本週惡手',
      sessionId: worst.id,
      libraryFileId: worst.libraryFileId,
    });
  } else {
    actions.push({
      id: 'open-report',
      label: lang === 'en' ? 'Open game report' : '開啟對局報告',
    });
  }

  if (metrics.dominantWeakPhase === 'opening') {
    actions.push({
      id: 'lessons',
      label: lang === 'en' ? 'Review opening lessons' : '複習佈局課程',
    });
  } else if (metrics.dominantWeakPhase === 'endgame') {
    actions.push({
      id: 'tsumego',
      label: lang === 'en' ? 'Practice life-and-death' : '練習死活題',
    });
  } else {
    actions.push({
      id: 'analyze-more',
      label: lang === 'en' ? 'Analyze a recent game' : '分析一盤近期對局',
    });
  }

  return actions.slice(0, 3);
}

/**
 * 結構化教練：永遠可用、零下載。依聚合指標產生繁中／英語摘要與可點擊建議。
 */
export function buildRuleCoachSummary(args: {
  metrics: LearnPeriodMetrics;
  recentSessions: StudySession[];
  lang?: UiLanguage;
  now?: number;
}): LearnCoachSummary {
  const lang = args.lang ?? 'zh-TW';
  const m = args.metrics;
  const period = periodLabel(m.days, lang);
  const phase =
    lang === 'en' ? phaseLabelEn(m.dominantWeakPhase) : phaseLabelZh(m.dominantWeakPhase);

  const paragraphs: string[] = [];
  if (lang === 'en') {
    paragraphs.push(
      `In the ${period} you logged ${m.games} game${m.games === 1 ? '' : 's'} (${m.wins}W–${m.losses}L${m.draws ? `–${m.draws}D` : ''}, ${winRateText(m.winRate, lang)}).`,
    );
    if (m.avgStudyScore !== null) {
      const delta =
        m.studyScoreDelta === null
          ? ''
          : m.studyScoreDelta >= 0
            ? ` (↑ ${m.studyScoreDelta.toFixed(1)} vs prior window)`
            : ` (↓ ${Math.abs(m.studyScoreDelta).toFixed(1)} vs prior window)`;
      paragraphs.push(`Average study score ${formatStudyScore(m.avgStudyScore)}${delta}.`);
    }
    if (m.latestKyuEstimate !== null) {
      const strengthDelta =
        m.kyuDelta === null
          ? ''
          : m.kyuDelta < 0
            ? ' — trending stronger'
            : m.kyuDelta > 0
              ? ' — trending softer'
              : ' — steady';
      paragraphs.push(`Latest strength band ${formatKyuEstimate(m.latestKyuEstimate)}${strengthDelta}.`);
    }
    if (m.dominantWeakPhase) {
      paragraphs.push(
        `Weakest phase signal: ${phase}${
          m.avgMeanPtLoss !== null ? ` (avg ${m.avgMeanPtLoss.toFixed(1)} pts lost)` : ''
        }. Focus reviews there first.`,
      );
    } else if (m.games === 0) {
      paragraphs.push('No study games yet. Play a ladder match or save a finished game to the library to start the curve.');
    } else {
      paragraphs.push('Keep logging reviewed games so phase weaknesses can surface.');
    }
  } else {
    paragraphs.push(
      `${period}共紀錄 ${m.games} 局（${m.wins} 勝 ${m.losses} 負${m.draws ? ` ${m.draws} 和` : ''}，${winRateText(m.winRate, lang)}）。`,
    );
    if (m.avgStudyScore !== null) {
      const delta =
        m.studyScoreDelta === null
          ? ''
          : m.studyScoreDelta >= 0
            ? `（較上期 ↑ ${m.studyScoreDelta.toFixed(1)}）`
            : `（較上期 ↓ ${Math.abs(m.studyScoreDelta).toFixed(1)}）`;
      paragraphs.push(`平均複盤指數 ${formatStudyScore(m.avgStudyScore)}${delta}。`);
    }
    if (m.latestKyuEstimate !== null) {
      const strengthDelta =
        m.kyuDelta === null
          ? ''
          : m.kyuDelta < 0
            ? '，有變強跡象'
            : m.kyuDelta > 0
              ? '，略為回落'
              : '，大致持平';
      paragraphs.push(`最近棋力帶約 ${formatKyuEstimate(m.latestKyuEstimate)}${strengthDelta}。`);
    }
    if (m.dominantWeakPhase) {
      paragraphs.push(
        `較弱相位偏「${phase}」${
          m.avgMeanPtLoss !== null ? `（平均目損 ${m.avgMeanPtLoss.toFixed(1)}）` : ''
        }，建議優先複習此階段。`,
      );
    } else if (m.games === 0) {
      paragraphs.push('尚無學習對局。打一盤天梯或把已完成對局存入棋譜庫，即可開始畫出棋力曲線。');
    } else {
      paragraphs.push('持續把有複盤的對局加入學習紀錄，才能看出開中殘弱點。');
    }
  }

  return {
    kind: 'rule',
    period: m.days,
    title: lang === 'en' ? `Summary · ${period}` : `摘要 · ${period}`,
    paragraphs,
    actions: pickActions(m, args.recentSessions, lang),
    generatedAt: args.now ?? Date.now(),
  };
}

/** 供本機 LLM 使用的精簡 JSON（禁止餵整盤 SGF）。 */
export function buildLearnLlmPayload(args: {
  metrics: LearnPeriodMetrics;
  recentSessions: StudySession[];
  lang?: UiLanguage;
}): Record<string, unknown> {
  const lang = args.lang ?? 'zh-TW';
  return {
    lang,
    periodDays: args.metrics.days,
    games: args.metrics.games,
    wins: args.metrics.wins,
    losses: args.metrics.losses,
    draws: args.metrics.draws,
    winRate: args.metrics.winRate,
    avgStudyScore: args.metrics.avgStudyScore,
    studyScoreDelta: args.metrics.studyScoreDelta,
    avgMeanPtLoss: args.metrics.avgMeanPtLoss,
    weakPhase: args.metrics.dominantWeakPhase,
    latestKyuEstimate: args.metrics.latestKyuEstimate,
    kyuDelta: args.metrics.kyuDelta,
    recent: args.recentSessions.slice(0, 5).map((s) => ({
      result: s.result,
      opponent: s.opponentLabel,
      studyScore: s.studyScore ?? null,
      meanPtLoss: s.meanPtLoss ?? null,
      weakPhase: s.weakPhase ?? null,
      boardSize: s.boardSize,
    })),
  };
}

export function parseLlmNarrativeText(
  text: string,
  period: LearnPeriodDays,
  fallback: LearnCoachSummary,
): LearnCoachSummary {
  const cleaned = text
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/^[\s-*•\d.)]+/, '').trim())
    .filter(Boolean)
    .slice(0, 5);
  if (cleaned.length === 0) {
    return { ...fallback, kind: 'rule' };
  }
  return {
    kind: 'llm',
    period,
    title: fallback.title,
    paragraphs: cleaned,
    actions: fallback.actions,
    generatedAt: Date.now(),
    fallbackParagraphs: fallback.paragraphs,
  };
}
