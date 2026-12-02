import type { GameNode } from '../types';
import type { UiLanguage } from './uiText';

export type AnalysisCoverageTone = 'empty' | 'partial' | 'complete';

export interface AnalysisCoverageSummary {
  analyzed: number;
  total: number;
  percent: number;
  valueLabel: string;
  stateLabel: string;
  title: string;
  tone: AnalysisCoverageTone;
}

export function isReportReadyAnalysis(analysis: GameNode['analysis']): boolean {
  if (!analysis) return false;
  if (!Number.isFinite(analysis.rootScoreLead) || !Number.isFinite(analysis.rootWinRate)) return false;
  if (analysis.moves.length > 0) return true;
  return typeof analysis.rootVisits === 'number' && Number.isFinite(analysis.rootVisits) && analysis.rootVisits > 1;
}

export function summarizeAnalysisCoverage(
  nodes: readonly Pick<GameNode, 'analysis'>[],
  options: {
    isAnalyzed?: (node: Pick<GameNode, 'analysis'>) => boolean;
    lang?: UiLanguage;
  } = {}
): AnalysisCoverageSummary {
  const total = nodes.length;
  const isAnalyzed = options.isAnalyzed ?? ((node: Pick<GameNode, 'analysis'>) => !!node.analysis);
  const analyzed = nodes.reduce((count, node) => count + (isAnalyzed(node) ? 1 : 0), 0);
  const percent = total > 0 ? analyzed / total : 0;
  const tone: AnalysisCoverageTone =
    total === 0 || analyzed === 0 ? 'empty' : analyzed === total ? 'complete' : 'partial';
  const zh = options.lang === 'zh-TW';
  const stateLabel = zh
    ? total === 0
      ? '無線路'
      : analyzed === 0
        ? '尚未分析'
        : analyzed === total
          ? '完整'
          : '部分'
    : total === 0
      ? 'No line'
      : analyzed === 0
        ? 'No analysis'
        : analyzed === total
          ? 'Complete'
          : 'Partial';

  return {
    analyzed,
    total,
    percent,
    valueLabel: total > 0 ? `${analyzed}/${total}` : '-',
    stateLabel,
    title: zh
      ? total > 0
        ? `目前線路分析覆蓋：${analyzed}/${total} 個局面。`
        : '尚未載入線路，無法顯示分析覆蓋。'
      : total > 0
        ? `Analysis coverage for the current line: ${analyzed}/${total} positions.`
        : 'Analysis coverage is unavailable until a line is loaded.',
    tone,
  };
}
