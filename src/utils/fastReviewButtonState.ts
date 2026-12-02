import type { AnalysisCoverageSummary } from './analysisCoverage';
import type { UiLanguage } from './uiText';

type GameProgressButtonSummary = {
  buttonLabel?: string;
  title?: string;
} | null;

export interface FastReviewButtonState {
  state: 'ready' | 'running' | 'complete';
  label: string;
  title: string;
  disabled: boolean;
  ariaLabel: string;
}

export function getFastReviewButtonState({
  isGameAnalysisRunning,
  gameProgress,
  analysisCoverage,
  readyLabel = 'Fast review',
  readyTitle = 'Run a fast review of the game',
  lang = 'en',
}: {
  isGameAnalysisRunning: boolean;
  gameProgress: GameProgressButtonSummary;
  analysisCoverage: AnalysisCoverageSummary;
  readyLabel?: string;
  readyTitle?: string;
  lang?: UiLanguage;
}): FastReviewButtonState {
  const zh = lang === 'zh-TW';
  if (isGameAnalysisRunning) {
    const title = gameProgress?.title ?? (zh ? '停止整局分析' : 'Stop game analysis');
    const stopPrefix = zh ? '停止' : 'Stop';
    return {
      state: 'running',
      label: `${stopPrefix} ${gameProgress?.buttonLabel ?? ''}`.trim() || (zh ? '停止' : 'Stop'),
      title,
      disabled: false,
      ariaLabel: title.toLowerCase().startsWith('stop ') || title.startsWith('停止')
        ? title
        : (zh ? '停止整局分析' : 'Stop game analysis'),
    };
  }

  if (analysisCoverage.total > 1 && analysisCoverage.tone === 'complete') {
    return {
      state: 'complete',
      label: zh ? '已覆盤' : 'Reviewed',
      title: zh
        ? `目前線路已完整分析（${analysisCoverage.valueLabel}）。若要更深一層請使用重新分析。`
        : `Current line is fully analyzed (${analysisCoverage.valueLabel}). Use Re-analyze game for a deeper pass.`,
      disabled: true,
      ariaLabel: zh ? '目前線路已完整分析' : 'Current line fully analyzed',
    };
  }

  return {
    state: 'ready',
    label: readyLabel,
    title: readyTitle,
    disabled: false,
    ariaLabel: readyTitle,
  };
}

export type FastMctsPanelButtonState = Omit<FastReviewButtonState, 'state'> & {
  state: FastReviewButtonState['state'] | 'blocked';
};

export function getFastMctsPanelButtonState({
  isGameAnalysisRunning,
  gameAnalysisType,
  gameAnalysisDone,
  gameAnalysisTotal,
  analysisCoverage,
  lang = 'en',
}: {
  isGameAnalysisRunning: boolean;
  gameAnalysisType: string | null;
  gameAnalysisDone: number;
  gameAnalysisTotal: number;
  analysisCoverage: AnalysisCoverageSummary;
  lang?: UiLanguage;
}): FastMctsPanelButtonState {
  const zh = lang === 'zh-TW';
  const isFastReviewRunning = isGameAnalysisRunning && gameAnalysisType === 'fast';
  if (isGameAnalysisRunning && !isFastReviewRunning) {
    return {
      state: 'blocked',
      label: zh ? '快速覆盤' : 'Fast review',
      title: zh
        ? `請先停止${gameAnalysisType ?? '目前'}分析再執行快速覆盤。`
        : `Stop ${gameAnalysisType ?? 'current'} analysis before starting a fast review.`,
      disabled: true,
      ariaLabel: zh
        ? `${gameAnalysisType ?? '目前'}分析進行中，無法執行快速覆盤`
        : `Fast review unavailable while ${gameAnalysisType ?? 'current'} analysis is running`,
    };
  }

  return getFastReviewButtonState({
    isGameAnalysisRunning: isFastReviewRunning,
    gameProgress: {
      buttonLabel: gameAnalysisTotal > 0
        ? (zh ? `快速（${gameAnalysisDone}/${gameAnalysisTotal}）` : `fast (${gameAnalysisDone}/${gameAnalysisTotal})`)
        : (zh ? '快速' : 'fast'),
      title: zh ? '停止快速覆盤' : 'Stop fast review',
    },
    analysisCoverage,
    readyLabel: zh ? '快速覆盤' : 'Fast review',
    readyTitle: zh ? '對目前線路執行快速覆盤' : 'Run a fast review of the current line',
    lang,
  });
}
