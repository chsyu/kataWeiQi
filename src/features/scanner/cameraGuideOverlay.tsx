import React from 'react';
import type { ScanGuideMode } from './types';

export interface CameraGuideOverlayProps {
  mode: ScanGuideMode;
  /** 提示文字（繁／英由呼叫端決定） */
  hint?: string;
  className?: string;
}

const CORNER_LABELS: Record<string, string> = {
  TL: '左上',
  TR: '右上',
  BL: '左下',
  BR: '右下',
  center: '中央',
};

type FramePlacement = {
  justify: 'center' | 'start' | 'end';
  align: 'center' | 'start' | 'end';
  /** 正方形邊長佔預覽較短邊的比例 */
  shortSideRatio: number;
};

function placementForMode(mode: ScanGuideMode): FramePlacement {
  if (mode.kind === 'full') {
    // 辨識需要棋盤幾乎佔滿取景；引導改為貼近邊緣的正方形，避免中間瘦長框誤導。
    return { justify: 'center', align: 'center', shortSideRatio: 0.96 };
  }
  const shortSideRatio = 0.78;
  switch (mode.corner) {
    case 'TL':
      return { justify: 'start', align: 'start', shortSideRatio };
    case 'TR':
      return { justify: 'end', align: 'start', shortSideRatio };
    case 'BL':
      return { justify: 'start', align: 'end', shortSideRatio };
    case 'BR':
      return { justify: 'end', align: 'end', shortSideRatio };
    default:
      return { justify: 'center', align: 'center', shortSideRatio };
  }
}

/**
 * 半透明取景引導：正方形網格（匹配棋盤），全盤採近滿幅，局部採角落框。
 */
export const CameraGuideOverlay: React.FC<CameraGuideOverlayProps> = ({
  mode,
  hint,
  className,
}) => {
  const boardSize = mode.kind === 'full' ? mode.boardSize : Math.max(3, mode.visibleSize);
  const lines = React.useMemo(() => {
    const coords: number[] = [];
    for (let i = 0; i < boardSize; i++) {
      coords.push(i / Math.max(1, boardSize - 1));
    }
    return coords;
  }, [boardSize]);

  const placement = placementForMode(mode);
  const cornerLabel = mode.kind === 'partial' ? CORNER_LABELS[mode.corner] : null;

  const justifyClass =
    placement.justify === 'start'
      ? 'justify-start'
      : placement.justify === 'end'
        ? 'justify-end'
        : 'justify-center';
  const alignClass =
    placement.align === 'start'
      ? 'items-start'
      : placement.align === 'end'
        ? 'items-end'
        : 'items-center';

  const side = `${(placement.shortSideRatio * 100).toFixed(2)}cqmin`;

  return (
    <div
      className={[
        'pointer-events-none absolute inset-0 flex',
        justifyClass,
        alignClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ containerType: 'size' }}
      data-camera-guide-overlay="true"
      data-camera-guide-kind={mode.kind}
      aria-hidden="true"
    >
      {/*
        以 cqmin（容器較短邊）決定正方形，全盤 ~96% 貼近邊緣。
        box-shadow 做暗角，避免舊版 viewBox stretch 把直式預覽拉成瘦長誤導框。
      */}
      <div
        className="relative"
        style={{
          width: side,
          height: side,
          boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)',
        }}
        data-camera-guide-frame="true"
      >
        <div className="absolute inset-0 rounded-[2px] border-2 border-white/90" />
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1 1" preserveAspectRatio="none">
          {lines.map((t, i) => (
            <React.Fragment key={`g-${i}`}>
              <line
                x1={t}
                y1={0}
                x2={t}
                y2={1}
                stroke="rgba(255,255,255,0.4)"
                strokeWidth={0.003}
              />
              <line
                x1={0}
                y1={t}
                x2={1}
                y2={t}
                stroke="rgba(255,255,255,0.4)"
                strokeWidth={0.003}
              />
            </React.Fragment>
          ))}
        </svg>
      </div>

      {(hint || cornerLabel) && (
        <div className="absolute bottom-3 left-0 right-0 z-[1] flex flex-col items-center gap-1 px-3 text-center">
          {cornerLabel ? (
            <span className="rounded bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
              {cornerLabel}
            </span>
          ) : null}
          {hint ? (
            <span className="rounded bg-black/55 px-2 py-1 text-[0.6875rem] text-white/95">
              {hint}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
};
