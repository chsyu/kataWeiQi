import React from 'react';
import type { StrengthSnapshot } from '../../utils/learnTypes';

interface LearnStrengthChartProps {
  snapshots: StrengthSnapshot[];
  isZh: boolean;
}

/** 簡易 SVG 折線：優先畫 Study Score，否則用 kyu（反轉使「變強」向上）。 */
export const LearnStrengthChart: React.FC<LearnStrengthChartProps> = ({ snapshots, isZh }) => {
  const points = snapshots
    .map((snap) => {
      if (typeof snap.studyScore === 'number') {
        return { at: snap.at, value: snap.studyScore, kind: 'score' as const };
      }
      if (typeof snap.kyuEstimate === 'number') {
        return { at: snap.at, value: 20 - snap.kyuEstimate, kind: 'kyu' as const };
      }
      return null;
    })
    .filter((p): p is { at: number; value: number; kind: 'score' | 'kyu' } => p !== null);

  if (points.length < 2) {
    return (
      <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-[var(--ui-border)] text-xs ui-text-faint">
        {isZh ? '對局足夠後會顯示棋力曲線' : 'Play more games to draw the strength curve'}
      </div>
    );
  }

  const width = 320;
  const height = 112;
  const pad = 8;
  const minV = Math.min(...points.map((p) => p.value));
  const maxV = Math.max(...points.map((p) => p.value));
  const spanV = Math.max(0.01, maxV - minV);
  const minT = points[0]!.at;
  const maxT = points[points.length - 1]!.at;
  const spanT = Math.max(1, maxT - minT);

  const coords = points.map((p) => {
    const x = pad + ((p.at - minT) / spanT) * (width - pad * 2);
    const y = height - pad - ((p.value - minV) / spanV) * (height - pad * 2);
    return `${x},${y}`;
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-28 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)]"
      role="img"
      aria-label={isZh ? '棋力曲線' : 'Strength curve'}
      data-learn-chart="true"
    >
      <polyline
        fill="none"
        stroke="var(--ui-accent)"
        strokeWidth="2"
        points={coords.join(' ')}
      />
      {coords.map((pair, index) => {
        const [x, y] = pair.split(',').map(Number);
        return <circle key={index} cx={x} cy={y} r="2.5" fill="var(--ui-accent)" />;
      })}
    </svg>
  );
};
