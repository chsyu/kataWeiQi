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

type FrameRect = { x: number; y: number; w: number; h: number };

/** 局部題：恢復原本角落／中央裁切框（約 72%），供幾何定格對齊。 */
function partialFrameRect(corner: 'TL' | 'TR' | 'BL' | 'BR' | 'center'): FrameRect {
  const size = 0.72;
  const margin = 0.06;
  switch (corner) {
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
}

type FullPlacement = {
  justify: 'center';
  align: 'center';
  shortSideRatio: number;
};

/**
 * 半透明取景引導：
 * - 全盤：近滿幅正方形（與辨識需求一致）
 * - 局部：恢復原本角落裁切框（幾何定格依賴此取景）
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

  const cornerLabel = mode.kind === 'partial' ? CORNER_LABELS[mode.corner] : null;

  // —— 局部題：原本 SVG 單位座標裁切框 ——
  if (mode.kind === 'partial') {
    const frame = partialFrameRect(mode.corner);
    return (
      <div
        className={['pointer-events-none absolute inset-0', className].filter(Boolean).join(' ')}
        data-camera-guide-overlay="true"
        data-camera-guide-kind="partial"
        aria-hidden="true"
      >
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
        >
          <defs>
            <mask id="camera-guide-partial-frame-mask">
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
            mask="url(#camera-guide-partial-frame-mask)"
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
  }

  // —— 全盤：近滿幅正方形 ——
  const placement: FullPlacement = {
    justify: 'center',
    align: 'center',
    shortSideRatio: 0.96,
  };
  const side = `${(placement.shortSideRatio * 100).toFixed(2)}cqmin`;

  return (
    <div
      className={[
        'pointer-events-none absolute inset-0 flex justify-center items-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ containerType: 'size' }}
      data-camera-guide-overlay="true"
      data-camera-guide-kind="full"
      aria-hidden="true"
    >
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

      {hint ? (
        <div className="absolute bottom-3 left-0 right-0 z-[1] flex flex-col items-center gap-1 px-3 text-center">
          <span className="rounded bg-black/55 px-2 py-1 text-[0.6875rem] text-white/95">
            {hint}
          </span>
        </div>
      ) : null}
    </div>
  );
};
