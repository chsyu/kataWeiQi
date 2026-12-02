import { formatResultScoreLead } from './manualScore';
import type { UiLanguage } from './uiText';

/**
 * The one glyph the app shows where a value has not been computed yet. Three
 * spellings were in use — an em dash, a hyphen and a double hyphen — and the
 * phone's readout row managed to show two of them side by side.
 */
export const NO_VALUE = '\u2014';

export function formatAnalysisWinRate(winRate: number | null | undefined): string {
  return typeof winRate === 'number' && Number.isFinite(winRate)
    ? `${(winRate * 100).toFixed(1)}%`
    : NO_VALUE;
}

export function formatWinRateFavorLabel(
  winRate: number | null | undefined,
  lang: UiLanguage = 'en',
): string {
  if (typeof winRate !== 'number' || !Number.isFinite(winRate)) return '';
  const zh = lang === 'zh-TW';
  if (winRate >= 0.48 && winRate <= 0.52) return zh ? '均勢' : 'Even';
  if (zh) return winRate > 0.5 ? '黑方占優' : '白方占優';
  return `${winRate > 0.5 ? 'Black' : 'White'} favored`;
}

export function formatAnalysisScoreLead(scoreLead: number | null | undefined): string {
  return typeof scoreLead === 'number' && Number.isFinite(scoreLead)
    ? formatResultScoreLead(scoreLead)
    : NO_VALUE;
}

export function formatReadableScoreLead(
  scoreLead: number | null | undefined,
  lang: UiLanguage = 'en',
): string {
  if (typeof scoreLead !== 'number' || !Number.isFinite(scoreLead)) return NO_VALUE;
  const zh = lang === 'zh-TW';
  if (Math.abs(scoreLead) < 0.05) return zh ? '均勢' : 'Even';
  if (zh) return `${scoreLead > 0 ? '黑' : '白'} +${Math.abs(scoreLead).toFixed(1)}`;
  return `${scoreLead > 0 ? 'Black' : 'White'} +${Math.abs(scoreLead).toFixed(1)}`;
}

export type PointsLostSummary = {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'muted';
};

export function summarizePointsLost(
  pointsLost: number | null | undefined,
  lang: UiLanguage = 'en',
): PointsLostSummary {
  if (typeof pointsLost !== 'number' || !Number.isFinite(pointsLost)) {
    return { label: NO_VALUE, tone: 'muted' };
  }

  const absolute = Math.abs(pointsLost);
  const zh = lang === 'zh-TW';
  if (absolute < 0.05) return { label: zh ? '最佳' : 'Best', tone: 'success' };
  if (pointsLost < 0) {
    return { label: zh ? `賺 ${absolute.toFixed(1)}` : `Gain ${absolute.toFixed(1)}`, tone: 'success' };
  }
  if (pointsLost < 1) {
    return { label: zh ? `損 ${absolute.toFixed(1)}` : `Lost ${absolute.toFixed(1)}`, tone: 'warning' };
  }
  return { label: zh ? `損 ${absolute.toFixed(1)}` : `Lost ${absolute.toFixed(1)}`, tone: 'danger' };
}

/** The one sentence every quality readout leans on; it used to be defined nowhere. */
export const POINTS_LOST_EXPLANATION =
  "How many points of final score a move gives away compared with the engine's best move.";

export const POINTS_LOST_EXPLANATION_ZH =
  '相對於引擎最佳著手，這一手大約會讓終局結果損失多少目。';

export function pointsLostExplanation(lang: UiLanguage = 'en'): string {
  return lang === 'zh-TW' ? POINTS_LOST_EXPLANATION_ZH : POINTS_LOST_EXPLANATION;
}
