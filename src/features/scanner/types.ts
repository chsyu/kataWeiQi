import type { BoardCornerPlacement } from '../../utils/partialBoardPlacement';
import type { PhotoBoardStone } from '../../utils/photoBoard';

/** 相機取景引導模式（全盤網格或局部死活裁切框）。 */
export type ScanGuideMode =
  | { kind: 'full'; boardSize: 9 | 13 | 19 }
  | {
      kind: 'partial';
      corner: PartialScanCorner;
      visibleSize: number;
    };

/** 局部題圖貼角；center 表示無外框、由使用者指定相對位置。 */
export type PartialScanCorner = 'TL' | 'TR' | 'BL' | 'BR' | 'center';

export type BoardVisionMethod =
  | 'tsumego-geometry'
  | 'opencv-grid'
  | 'moku'
  | 'manual';

export type StoneColor = PhotoBoardStone;

export interface BoardVisionResult {
  boardSize: number;
  /** 長度 boardSize²，row-major */
  stones: StoneColor[];
  /** 影像座標交叉點，可供除錯疊圖 */
  intersections?: Array<{ x: number; y: number }>;
  confidence: number;
  method: BoardVisionMethod;
  /** 通道 A 自動推得的貼角（center 表示無法由外框判斷） */
  detectedCorner?: PartialScanCorner;
  /**
   * 軸對齊四角（影像比例 0..1）。局部題應使用此角點，
   * 勿套用全盤透視角以免格線嚴重歪斜。
   */
  corners?: import('../../utils/photoBoardCorners').CornerFractions | null;
}

export interface TsumegoVisionOptions {
  expectedCorner?: PartialScanCorner;
  /** 期望可見格數；未指定時由棋子間距推估 */
  expectedBoardSize?: number;
  targetFullSize?: 19;
}

export interface FullBoardVisionOptions {
  boardSize: 9 | 13 | 19;
  /** 降採樣最長邊上限，節省手機記憶體 */
  maxSide?: number;
  /** OpenCV 載入＋初始化逾時（毫秒） */
  loadTimeoutMs?: number;
}

export const PARTIAL_CORNER_TO_PLACEMENT: Record<
  Exclude<PartialScanCorner, 'center'>,
  BoardCornerPlacement
> = {
  TL: 'top-left',
  TR: 'top-right',
  BL: 'bottom-left',
  BR: 'bottom-right',
};

export const PLACEMENT_TO_PARTIAL_CORNER: Record<BoardCornerPlacement, Exclude<PartialScanCorner, 'center'>> = {
  'top-left': 'TL',
  'top-right': 'TR',
  'bottom-left': 'BL',
  'bottom-right': 'BR',
};

export function partialCornerToPlacement(
  corner: PartialScanCorner,
): BoardCornerPlacement {
  if (corner === 'center') return 'top-left';
  return PARTIAL_CORNER_TO_PLACEMENT[corner];
}
