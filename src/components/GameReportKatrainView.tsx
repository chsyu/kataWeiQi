import React from 'react';
import type { Player } from '../types';
import {
  GAME_REPORT_PHASES,
  type GameReport,
  type GameReportPhaseFilter,
} from '../utils/gameReport';
import { KATRAIN_LOSS_COLORS, type GameReportText } from '../utils/gameReportText';

type PhaseCounts = Record<GameReportPhaseFilter, { analyzed: number; total: number }>;

interface GameReportKatrainViewProps {
  text: GameReportText;
  report: GameReport;
  phaseFilter: GameReportPhaseFilter;
  phaseCounts: PhaseCounts;
  playerNames: Record<Player, string>;
  onPhaseChange: (phase: GameReportPhaseFilter) => void;
  onBucketFilter: (index: number | null) => void;
  bucketFilter: number | null;
}

function fmtNum(value: number | undefined, digits = 1): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

function fmtPct(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(1)}%`;
}

/**
 * KaTrain 風格精簡表現報告：相位切換、四列關鍵數據、目損色階直方圖。
 */
export const GameReportKatrainView: React.FC<GameReportKatrainViewProps> = ({
  text,
  report,
  phaseFilter,
  phaseCounts,
  playerNames,
  onPhaseChange,
  onBucketFilter,
  bucketFilter,
}) => {
  const players: Player[] = ['black', 'white'];
  const maxHist = Math.max(
    1,
    ...report.histogram.map((row) => Math.max(row.black, row.white)),
  );

  const keyRows: Array<{ label: string; value: (p: Player) => string }> = [
    { label: text.accuracy, value: (p) => fmtNum(report.stats[p].accuracy, 1) },
    { label: text.meanPtLoss, value: (p) => fmtNum(report.stats[p].meanPtLoss, 2) },
    { label: text.aiTopMatch, value: (p) => fmtPct(report.stats[p].aiTopMove) },
    { label: text.aiTop5Match, value: (p) => fmtPct(report.stats[p].aiTop5Move) },
  ];

  return (
    <div className="space-y-4" data-game-report-katrain="true">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {GAME_REPORT_PHASES.map((phase) => {
          const meta = text.phase[phase.key];
          const counts = phaseCounts[phase.key] ?? { analyzed: 0, total: 0 };
          const active = phaseFilter === phase.key;
          const disabled = phase.key !== 'all' && counts.total === 0;
          return (
            <button
              key={phase.key}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => {
                if (!disabled) onPhaseChange(phase.key);
              }}
              className={[
                'min-h-11 rounded-lg border px-2 py-2 text-sm font-semibold transition-colors',
                active
                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
                  : disabled
                    ? 'cursor-not-allowed border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] opacity-55'
                    : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]',
              ].join(' ')}
            >
              <span className="block truncate">{meta.label}</span>
              <span className="mt-0.5 block font-mono text-[0.6875rem] opacity-80">
                {counts.analyzed}/{counts.total}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.22)]">
        <div className="flex items-center justify-center gap-6 border-b border-[var(--ui-border)] pb-3">
          {players.map((player) => (
            <div key={player} className="flex min-w-0 items-center gap-2">
              <span
                className={[
                  'grid h-8 w-8 place-items-center rounded-full text-xs font-bold',
                  player === 'black'
                    ? 'bg-zinc-900 text-white border border-zinc-600'
                    : 'bg-zinc-100 text-zinc-900 border border-zinc-300',
                ].join(' ')}
                aria-hidden="true"
              >
                {player === 'black' ? '●' : '○'}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[var(--ui-text)]">{playerNames[player]}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] ui-text-faint">
          {text.keyData}
        </div>
        <div className="mt-2 grid grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))] gap-x-2 gap-y-2 text-sm">
          <div />
          {players.map((player) => (
            <div key={`head-${player}`} className="text-center text-[0.6875rem] font-semibold ui-text-faint truncate">
              {playerNames[player]}
            </div>
          ))}
          {keyRows.map((row) => (
            <React.Fragment key={row.label}>
              <div className="min-w-0 pr-1 text-[var(--ui-text-muted)] leading-snug">{row.label}</div>
              {players.map((player) => (
                <div
                  key={`${row.label}-${player}`}
                  className="text-center font-mono tabular-nums text-[var(--ui-text)]"
                >
                  {report.stats[player].numMoves > 0 ? row.value(player) : '—'}
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
        {(report.stats.black.numMoves === 0 && report.stats.white.numMoves === 0) && (
          <p className="mt-3 text-xs ui-text-faint">{text.needsAnalysis}</p>
        )}
      </div>

      <div className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.22)]">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-wide ui-text-faint">
          <span className="text-left">{text.moves}</span>
          <span className="text-center">{text.pointLoss}</span>
          <span className="text-right">{text.moves}</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {report.labels.map((label, idx) => {
            const row = report.histogram[idx] ?? { black: 0, white: 0 };
            const color = KATRAIN_LOSS_COLORS[Math.min(idx, KATRAIN_LOSS_COLORS.length - 1)] ?? '#94a3b8';
            const blackPct = `${Math.round((row.black / maxHist) * 100)}%`;
            const whitePct = `${Math.round((row.white / maxHist) * 100)}%`;
            const active = bucketFilter === idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onBucketFilter(active ? null : idx)}
                className={[
                  'grid w-full grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-[var(--ui-surface-2)]',
                  active ? 'ring-1 ring-[var(--ui-accent)]' : '',
                ].join(' ')}
                aria-label={`${text.pointLoss} ${label}`}
              >
                <span className="flex h-2.5 justify-end overflow-hidden rounded-full bg-[var(--ui-surface-2)]">
                  <span
                    className="h-full rounded-full"
                    style={{ width: blackPct, backgroundColor: color }}
                  />
                </span>
                <span className="text-center font-mono text-[0.75rem] text-[var(--ui-text-muted)]">
                  <span className="mr-1 tabular-nums text-[var(--ui-text)]">{row.black}</span>
                  {label}
                  <span className="ml-1 tabular-nums text-[var(--ui-text)]">{row.white}</span>
                </span>
                <span className="flex h-2.5 overflow-hidden rounded-full bg-[var(--ui-surface-2)]">
                  <span
                    className="h-full rounded-full"
                    style={{ width: whitePct, backgroundColor: color }}
                  />
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-[0.6875rem] ui-text-faint">{text.histogramHint}</p>
      </div>
    </div>
  );
};
