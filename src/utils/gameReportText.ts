import type { GameReportPhaseFilter } from './gameReport';
import { resolveUiLanguage, type UiLanguage } from './uiText';
import type { AppLocaleId } from '../types';

export type GameReportText = {
  kicker: string;
  title: string;
  close: string;
  guide: string;
  emptyTitle: string;
  emptyBody: string;
  keyData: string;
  accuracy: string;
  meanPtLoss: string;
  aiTopMatch: string;
  aiTop5Match: string;
  pointLoss: string;
  moves: string;
  showDetails: string;
  hideDetails: string;
  needsAnalysis: string;
  allPlayers: string;
  phase: Record<GameReportPhaseFilter, { label: string; compact: string }>;
  histogramHint: string;
  partialAnalysis: string;
  analysisComplete: string;
  reviewRunning: string;
  noMovesToReview: string;
  runFastReview: string;
  reRunFastReview: string;
  stopAnalysis: (type: string, progress: string) => string;
  fastReviewUpdating: (progress: string) => string;
  partialAnalysisDetail: (analyzed: number, total: number, reviewScope: string) => string;
  analysisCompleteDetail: string;
  noMovesDetail: string;
  printSavePdf: string;
  preparingPrint: string;
  done: string;
  fastReviewScope: string;
  phaseReviewScope: (phase: string) => string;
};

const ZH: GameReportText = {
  kicker: 'KataGo 複盤',
  title: '表現報告',
  close: '關閉表現報告',
  guide: '說明',
  emptyTitle: '尚無可複盤的著手',
  emptyBody: '請先在棋盤對弈或開啟含著手的 SGF，並完成分析後再查看表現報告。',
  keyData: '關鍵數據',
  accuracy: '準確度評分',
  meanPtLoss: '平均損失目數',
  aiTopMatch: 'AI 最佳選點重合度 %',
  aiTop5Match: 'AI 前 5 佳選點重合度 %',
  pointLoss: '目數損失',
  moves: '步數',
  showDetails: '顯示詳細分析',
  hideDetails: '收起詳細分析',
  needsAnalysis: '需連續著手皆有分析才能計算目損。可先執行快速全盤分析。',
  allPlayers: '雙方',
  phase: {
    all: { label: '全局', compact: '全局' },
    opening: { label: '開局', compact: '開局' },
    middleGame: { label: '中盤', compact: '中盤' },
    endgame: { label: '終盤', compact: '終盤' },
  },
  histogramHint: '點擊色條可篩選該目損區間',
  partialAnalysis: '部分分析',
  analysisComplete: '分析完成',
  reviewRunning: '覆盤進行中',
  noMovesToReview: '尚無可覆盤著手',
  runFastReview: '執行快速覆盤',
  reRunFastReview: '重新快速覆盤',
  stopAnalysis: (type, progress) => `停止${type}${progress}`,
  fastReviewUpdating: (progress) => `快速覆盤正在更新報告${progress}。`,
  partialAnalysisDetail: (analyzed, total, reviewScope) =>
    `${analyzed}/${total} 手已有報告等級的連續分析。請執行${reviewScope}以補齊缺口。`,
  analysisCompleteDetail: '此篩選範圍的每一手都有連續分析，報告已完整。',
  noMovesDetail: '請先載入或對弈出含著手的棋譜，再執行報告覆盤。',
  printSavePdf: '列印／儲存 PDF',
  preparingPrint: '準備列印中…',
  done: '完成',
  fastReviewScope: '快速覆盤',
  phaseReviewScope: (phase) => `${phase}覆盤`,
};

const EN: GameReportText = {
  kicker: 'KaTrain Report',
  title: 'Performance Report',
  close: 'Close performance report',
  guide: 'Guide',
  emptyTitle: 'No moves to review',
  emptyBody: 'Play a game or open an SGF with moves, then analyze to see this report.',
  keyData: 'Key Data',
  accuracy: 'Accuracy Rating',
  meanPtLoss: 'Average Point Loss',
  aiTopMatch: 'AI Top Pick Match %',
  aiTop5Match: 'AI Top 5 Match %',
  pointLoss: 'Point Loss',
  moves: 'Moves',
  showDetails: 'Show detailed analysis',
  hideDetails: 'Hide detailed analysis',
  needsAnalysis: 'Point loss needs analysis on consecutive moves. Run a fast full-game review first.',
  allPlayers: 'Both',
  phase: {
    all: { label: 'Full Game', compact: 'All' },
    opening: { label: 'Opening', compact: 'Opening' },
    middleGame: { label: 'Mid-game', compact: 'Middle' },
    endgame: { label: 'Endgame', compact: 'Endgame' },
  },
  histogramHint: 'Tap a bar to filter that loss bucket',
  partialAnalysis: 'Partial analysis',
  analysisComplete: 'Analysis complete',
  reviewRunning: 'Review running',
  noMovesToReview: 'No moves to review',
  runFastReview: 'Run fast review',
  reRunFastReview: 'Re-run fast review',
  stopAnalysis: (type, progress) => `Stop ${type}${progress}`,
  fastReviewUpdating: (progress) => `Fast review is updating the report${progress}.`,
  partialAnalysisDetail: (analyzed, total, reviewScope) =>
    `${analyzed}/${total} moves have report-grade consecutive analysis. Run ${reviewScope} to fill the gaps.`,
  analysisCompleteDetail: 'Every move in this filter has consecutive analysis, so the report is complete.',
  noMovesDetail: 'Load or play a game with moves before running a report review.',
  printSavePdf: 'Print / Save PDF',
  preparingPrint: 'Preparing print...',
  done: 'Done',
  fastReviewScope: 'fast review',
  phaseReviewScope: (phase) => `${phase} review`,
};

export function getGameReportText(appLocale?: AppLocaleId): GameReportText {
  return resolveUiLanguage(appLocale) === 'en' ? EN : ZH;
}

export function getGameReportUiLanguage(appLocale?: AppLocaleId): UiLanguage {
  return resolveUiLanguage(appLocale);
}

/** KaTrain 色階（目損由大到小）：紫／紅／橙／黃／淺綠／深綠 */
export const KATRAIN_LOSS_COLORS = [
  '#a855f7', // ≥12
  '#ef4444', // ≥6
  '#f97316', // ≥3
  '#eab308', // ≥1.5
  '#84cc16', // ≥0.5
  '#15803d', // <0.5
] as const;
