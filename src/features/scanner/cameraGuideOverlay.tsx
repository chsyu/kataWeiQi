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

/**
 * 半透明 SVG 取景引導：全盤 N×N 網格，或局部角落／中央裁切框。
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
      coords.push(i / (boardSize - 1));
    }
    return coords;
  }, [boardSize]);

  // 局部模式：裁切框佔視窗約 72%，並依角落偏移
  const frame = React.useMemo(() => {
    if (mode.kind === 'full') {
      return { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
    }
    const size = 0.72;
    const margin = 0.06;
    switch (mode.corner) {
      case 'TL':
        return { x: margin, y: margin, w: size, h: size };
      case 'TR':
        return { x: 1 - margin - size, y: margin, w: size, h: size };
      case 'BL':
        return { x: margin, y: 1 - margin - size, w: size, h: size };
      case 'BR':
        return { x: 1 - margin - size, y: 1 - margin - size, w: size, h: size };
      default:
        return { x: (1 - size) / 2, y: (1 - size) / 2, w: size, h: size };
    }
  }, [mode]);

  const cornerLabel = mode.kind === 'partial' ? CORNER_LABELS[mode.corner] : null;

  return (
    <div
      className={['pointer-events-none absolute inset-0', className].filter(Boolean).join(' ')}
      data-camera-guide-overlay="true"
      data-camera-guide-kind={mode.kind}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
      >
        {/* 暗角遮罩：框外半透明黑 */}
        <defs>
          <mask id="camera-guide-frame-mask">
            <rect x="0" y="0" width="1" height="1" fill="white" />
            <rect
              x={frame.x}
              y={frame.y}
              width={frame.w}
              height={frame.h}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="1"
          height="1"
          fill="rgba(0,0,0,0.45)"
          mask="url(#camera-guide-frame-mask)"
        />
        <rect
          x={frame.x}
          y={frame.y}
          width={frame.w}
          height={frame.h}
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth={0.006}
        />
        {lines.map((t, i) => {
          const x = frame.x + t * frame.w;
          const y = frame.y + t * frame.h;
          return (
            <React.Fragment key={`g-${i}`}>
              <line
                x1={x}
                y1={frame.y}
                x2={x}
                y2={frame.y + frame.h}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={0.002}
              />
              <line
                x1={frame.x}
                y1={y}
                x2={frame.x + frame.w}
                y2={y}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={0.002}
              />
            </React.Fragment>
          );
        })}
      </svg>
      {(hint || cornerLabel) && (
        <div className="absolute bottom-3 left-0 right-0 flex flex-col items-center gap-1 px-3 text-center">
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
