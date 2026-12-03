import React from 'react';
import type { BoardSize } from '../types';
import type { PhotoBoardStone, PhotoBoardTraceTool } from '../utils/photoBoard';
import {
  areCornersUsable,
  CORNER_LABELS,
  cornerFractionFromPointer,
  cornerFractionToElementPoint,
  type CornerFractions,
} from '../utils/photoBoardCorners';
import {
  buildPerspectiveGridLines,
  CORNER_HANDLE_COLORS,
  hitTestBoardIntersection,
  projectStoneMarkers,
} from '../utils/photoBoardOverlay';
import { getResizeObserverConstructor } from '../utils/resizeObserver';

export type CalibrationStep = 'corners' | 'stones';

type Props = {
  photoUrl: string;
  boardSize: BoardSize;
  step: CalibrationStep;
  stones: readonly PhotoBoardStone[];
  corners: CornerFractions | null;
  tool: PhotoBoardTraceTool;
  t: (zh: string, en: string) => string;
  /** 正在自動辨識時顯示遮罩；勿用「無角點」推斷，否則雙通道成功後會永遠卡住 */
  isDetecting?: boolean;
  detectingLabel?: string | null;
  onPhotoNaturalSize: (size: { width: number; height: number }) => void;
  onCornersChange: (corners: CornerFractions) => void;
  onStonePaint: (index: number, value: PhotoBoardStone) => void;
  getPaintValue: (current: PhotoBoardStone) => PhotoBoardStone;
};

const CORNER_NAMES_ZH = ['左上', '右上', '右下', '左下'] as const;

export const PhotoBoardCalibrationView: React.FC<Props> = ({
  photoUrl,
  boardSize,
  step,
  stones,
  corners,
  tool,
  t,
  isDetecting = false,
  detectingLabel = null,
  onPhotoNaturalSize,
  onCornersChange,
  onStonePaint,
  getPaintValue,
}) => {
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [natural, setNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [box, setBox] = React.useState<{ width: number; height: number } | null>(null);
  const [draggingCorner, setDraggingCorner] = React.useState<number | null>(null);
  const paintingRef = React.useRef(false);
  const paintValueRef = React.useRef<PhotoBoardStone>(null);
  const lastPaintIndexRef = React.useRef<number | null>(null);

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const size = { width: img.naturalWidth, height: img.naturalHeight };
    setNatural(size);
    onPhotoNaturalSize(size);
  };

  React.useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const update = () => setBox({ width: img.clientWidth, height: img.clientHeight });
    update();
    const ResizeObserverConstructor = getResizeObserverConstructor();
    const observer = ResizeObserverConstructor ? new ResizeObserverConstructor(update) : null;
    observer?.observe(img);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [photoUrl, natural]);

  const moveCorner = React.useCallback(
    (index: number, clientX: number, clientY: number) => {
      const img = imgRef.current;
      if (!img || !natural || !corners) return;
      const rect = img.getBoundingClientRect();
      const next = cornerFractionFromPointer(
        clientX - rect.left,
        clientY - rect.top,
        rect.width,
        rect.height,
        natural.width,
        natural.height
      );
      const updated = corners.map((corner, i) => (i === index ? next : corner)) as unknown as CornerFractions;
      if (areCornersUsable(updated)) onCornersChange(updated);
    },
    [corners, natural, onCornersChange]
  );

  const paintAtClient = React.useCallback(
    (clientX: number, clientY: number, begin: boolean) => {
      const img = imgRef.current;
      if (!img || !natural || !corners || !areCornersUsable(corners)) return;
      const rect = img.getBoundingClientRect();
      const fraction = cornerFractionFromPointer(
        clientX - rect.left,
        clientY - rect.top,
        rect.width,
        rect.height,
        natural.width,
        natural.height
      );
      const index = hitTestBoardIntersection(fraction, corners, boardSize);
      if (index == null) return;
      if (begin) {
        paintValueRef.current = getPaintValue(stones[index] ?? null);
        lastPaintIndexRef.current = null;
      }
      if (lastPaintIndexRef.current === index) return;
      lastPaintIndexRef.current = index;
      onStonePaint(index, paintValueRef.current);
    },
    [boardSize, corners, getPaintValue, natural, onStonePaint, stones]
  );

  const gridLines =
    corners && natural && box && areCornersUsable(corners)
      ? buildPerspectiveGridLines(corners, boardSize, box.width, box.height, natural.width, natural.height)
      : [];

  // 角點步驟也顯示棋子標記，避免「已辨識卻看起來像空白／只有角」的誤解
  const stoneMarkers =
    corners && natural && box && areCornersUsable(corners)
      ? projectStoneMarkers(stones, corners, boardSize, box.width, box.height, natural.width, natural.height)
      : [];

  return (
    <div
      className="relative mx-auto w-full max-w-[min(100%,720px)] overflow-hidden rounded-xl bg-black/80"
      data-photo-board-calibration="true"
      data-photo-board-step={step}
    >
      <img
        ref={imgRef}
        src={photoUrl}
        alt={t('棋盤照片', 'Board photo')}
        className="block h-auto max-h-[min(62vh,640px)] w-full object-contain select-none"
        draggable={false}
        onLoad={handleLoad}
        data-photo-board-preview="true"
      />

      {corners && natural && box ? (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
          data-photo-board-grid-overlay="true"
        >
          <polygon
            points={corners
              .map((corner) => {
                const pt = cornerFractionToElementPoint(
                  corner,
                  box.width,
                  box.height,
                  natural.width,
                  natural.height
                );
                return `${pt.x},${pt.y}`;
              })
              .join(' ')}
            fill="rgba(59,130,246,0.12)"
            stroke="rgb(59,130,246)"
            strokeWidth={2}
          />
          {gridLines.map((line, index) => (
            <line
              key={index}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke="rgba(96,165,250,0.85)"
              strokeWidth={1}
            />
          ))}
        </svg>
      ) : null}

      {step === 'corners' && corners && natural && box
        ? corners.map((corner, index) => {
            const pt = cornerFractionToElementPoint(
              corner,
              box.width,
              box.height,
              natural.width,
              natural.height
            );
            return (
              <button
                key={index}
                type="button"
                className="absolute z-10 touch-none"
                style={{ left: pt.x, top: pt.y, transform: 'translate(-50%, -50%)' }}
                aria-label={t(`拖曳${CORNER_NAMES_ZH[index]}角點`, `Drag ${CORNER_LABELS[index]} corner`)}
                data-photo-board-corner={index}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDraggingCorner(index);
                  moveCorner(index, event.clientX, event.clientY);
                }}
                onPointerMove={(event) => {
                  if (draggingCorner !== index) return;
                  moveCorner(index, event.clientX, event.clientY);
                }}
                onPointerUp={() => setDraggingCorner(null)}
                onPointerCancel={() => setDraggingCorner(null)}
              >
                <span
                  className="block h-5 w-5 rounded-full border-2 border-white shadow-md"
                  style={{ backgroundColor: CORNER_HANDLE_COLORS[index] }}
                />
              </button>
            );
          })
        : null}

      {stoneMarkers.map((marker) => (
        <span
          key={marker.index}
          className={[
            'pointer-events-none absolute z-[5] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/90 shadow',
            step === 'corners' ? 'opacity-80' : '',
            marker.color === 'black' ? 'bg-sky-500' : 'bg-orange-300',
          ].join(' ')}
          style={{ left: marker.x, top: marker.y }}
          data-photo-board-stone-marker={marker.color}
          data-photo-board-stone-index={marker.index}
        />
      ))}

      {step === 'stones' ? (
        <div
          className="absolute inset-0 z-[6] touch-none"
          data-photo-board-stone-hitlayer="true"
          data-photo-board-tool={tool}
          onPointerDown={(event) => {
            event.preventDefault();
            paintingRef.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            paintAtClient(event.clientX, event.clientY, true);
          }}
          onPointerMove={(event) => {
            if (!paintingRef.current) return;
            paintAtClient(event.clientX, event.clientY, false);
          }}
          onPointerUp={() => {
            paintingRef.current = false;
            lastPaintIndexRef.current = null;
          }}
          onPointerCancel={() => {
            paintingRef.current = false;
            lastPaintIndexRef.current = null;
          }}
        />
      ) : null}

      {isDetecting ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/35 px-4">
          <div className="max-w-sm space-y-1 rounded-xl bg-black/70 px-4 py-3 text-center text-sm text-white">
            <p>
              {detectingLabel
                || t('AI 正在自動辨識棋盤範圍…', 'AI is detecting the board bounds…')}
            </p>
            <p className="text-xs text-white/80">
              {t('過慢請按上方「取消辨識」', 'If too slow, tap Cancel detect above')}
            </p>
          </div>
        </div>
      ) : corners ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-center text-xs text-white">
          {step === 'corners'
            ? t('拖動角點使其與棋盤邊緣精確對齊', 'Drag the corners to align with the board edges')
            : t('點擊交叉點可手動校正棋子', 'Tap intersections to correct stones')}
        </p>
      ) : step === 'stones' ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-center text-xs text-white">
          {t('點擊交叉點可手動校正棋子', 'Tap intersections to correct stones')}
        </p>
      ) : (
        <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-center text-xs text-white">
          {t('可拖曳角點手動對齊，或等待／重試自動辨識', 'Drag corners to align, or retry auto-detect')}
        </p>
      )}
    </div>
  );
};
