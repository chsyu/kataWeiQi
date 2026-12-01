import React from 'react';
import { parseKomiInput } from '../utils/komiInput';
import {
  FaArrowsAltH,
  FaArrowsAltV,
  FaCamera,
  FaEraser,
  FaExchangeAlt,
  FaFolderOpen,
  FaLayerGroup,
  FaMagic,
  FaPlay,
  FaRedo,
  FaTimes,
  FaTrash,
  FaUndo,
} from 'react-icons/fa';
import type { BoardSize, BoardState, Player } from '../types';
import { BOARD_SIZES } from '../utils/boardSize';
import {
  PHOTO_BOARD_IMAGE_ACCEPT,
  buildPhotoBoardSetupSgf,
  computePhotoBoardDelta,
  findPhotoBoardMoveDelta,
  getPhotoBoardTracePaintValue,
  isPhotoBoardImageFile,
  photoBoardPointLabel,
  type PhotoBoardDeltaStone,
  photoBoardStonesFromBoard,
  resizePhotoBoardStones,
  summarizePhotoBoardDelta,
  swapPhotoBoardStoneColors,
  transformPhotoBoardStones,
  type PhotoBoardMoveDelta,
  type PhotoBoardStone,
  type PhotoBoardTraceTransform,
  type PhotoBoardTraceTool,
} from '../utils/photoBoard';
import {
  DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY,
  getPhotoBoardRecognitionOptionsForSensitivity,
  recognizePhotoBoardFromImageUrl,
} from '../utils/photoBoardRecognition';
import {
  recognizePhotoBoardWithMoku,
  type MokuProgressEvent,
} from '../utils/mokuClient';
import { createObjectUrl, revokeObjectUrl } from '../utils/objectUrl';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { isTextEntryTarget } from '../utils/keyboardTarget';
import { detectCameraAvailability, type CameraAvailability } from '../utils/cameraAvailability';
import { getResizeObserverConstructor } from '../utils/resizeObserver';
import { resolveUiLanguage } from '../utils/uiText';
import { useGameStore } from '../store/gameStore';
import {
  areCornersUsable,
  CORNER_LABELS,
  cornerFractionFromPointer,
  cornerFractionToElementPoint,
  cornersToImagePixels,
  defaultCornerFractions,
  type CornerFractions,
} from '../utils/photoBoardCorners';
import { CameraCaptureModal } from './CameraCaptureModal';

export interface PhotoBoardImportOptions {
  /** Start KataGo analysis as soon as the position is loaded. */
  analyze?: boolean;
}

interface PhotoBoardModalProps {
  onClose: () => void;
  onImportSgf: (sgf: string, options?: PhotoBoardImportOptions) => void | Promise<void>;
  onAddSetupStones?: (stones: Array<{ x: number; y: number; player: Player }>, boardSize: BoardSize) => void | Promise<void>;
  onPlayMove?: (x: number, y: number) => void | Promise<void>;
  defaultBoardSize: BoardSize;
  defaultKomi: number;
  currentBoard?: BoardState;
  currentPlayer?: Player;
  initialPhotoFile?: File | null;
  returnFocus?: HTMLElement | null;
}

type TraceTool = PhotoBoardTraceTool;
type PhotoFit = 'cover' | 'contain';
type MobilePhotoBoardTab = 'photo' | 'trace';

const makeEmptyStones = (boardSize: BoardSize): PhotoBoardStone[] =>
  Array.from({ length: boardSize * boardSize }, () => null);

const gtpPoint = (index: number, boardSize: BoardSize): string =>
  photoBoardPointLabel(index % boardSize, Math.floor(index / boardSize), boardSize);

// Same order as CORNER_LABELS: top-left, top-right, bottom-right, bottom-left.
const CORNER_NAMES_ZH = ['左上', '右上', '右下', '左下'] as const;

export const PhotoBoardModal: React.FC<PhotoBoardModalProps> = ({
  onClose,
  onImportSgf,
  onAddSetupStones,
  onPlayMove,
  defaultBoardSize,
  defaultKomi,
  currentBoard,
  currentPlayer,
  initialPhotoFile = null,
  returnFocus,
}) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  // Stable per language so the callbacks below do not churn every render.
  const t = React.useMemo(() => (zh: string, en: string): string => (isEn ? en : zh), [isEn]);
  const galleryInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const photoUrlRef = React.useRef<string | null>(null);
  const traceBoardRef = React.useRef<HTMLDivElement>(null);
  const isTracePaintingRef = React.useRef(false);
  const tracePaintValueRef = React.useRef<PhotoBoardStone>(null);
  const lastTracePaintIndexRef = React.useRef<number | null>(null);
  const ignoreNextTraceClickRef = React.useRef(false);
  const initialTraceTool = currentPlayer ?? 'black';
  const toolRef = React.useRef<TraceTool>(initialTraceTool);
  const [boardSize, setBoardSize] = React.useState<BoardSize>(defaultBoardSize);
  // Held as typed, for the same reason as New Game: Number('') is 0.
  const [komiText, setKomiText] = React.useState(() => String(defaultKomi));
  const komi = parseKomiInput(komiText);
  const [nextPlayer, setNextPlayer] = React.useState<Player>(() => currentPlayer ?? 'black');
  const [tool, setToolState] = React.useState<TraceTool>(initialTraceTool);
  const [stones, setStones] = React.useState<PhotoBoardStone[]>(() => makeEmptyStones(defaultBoardSize));
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null);
  const [photoName, setPhotoName] = React.useState<string>('');
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [photoUnderlay, setPhotoUnderlay] = React.useState(true);
  const [photoOpacity, setPhotoOpacity] = React.useState(0.45);
  const [photoFit, setPhotoFit] = React.useState<PhotoFit>('cover');
  const [photoZoom, setPhotoZoom] = React.useState(1);
  const [photoOffsetX, setPhotoOffsetX] = React.useState(0);
  const [photoOffsetY, setPhotoOffsetY] = React.useState(0);
  const [photoRotation, setPhotoRotation] = React.useState(0);
  const [mobileTab, setMobileTab] = React.useState<MobilePhotoBoardTab>('photo');
  const [showDeltaOverlay, setShowDeltaOverlay] = React.useState(true);
  const [cameraAvailability, setCameraAvailability] = React.useState<CameraAvailability>('unknown');
  const [liveCameraSupported, setLiveCameraSupported] = React.useState(false);
  const [cameraCaptureOpen, setCameraCaptureOpen] = React.useState(false);
  const [isAutoTracing, setIsAutoTracing] = React.useState(false);
  const [autoTraceStatus, setAutoTraceStatus] = React.useState<string | null>(null);
  const [autoTraceSensitivity, setAutoTraceSensitivity] = React.useState(DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY);
  const [mokuDownloadPercent, setMokuDownloadPercent] = React.useState<number | null>(null);
  const [showManualCorners, setShowManualCorners] = React.useState(false);
  const photoImgRef = React.useRef<HTMLImageElement | null>(null);
  const autoRecognizedUrlRef = React.useRef<string | null>(null);
  const [photoNatural, setPhotoNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [cornerFractions, setCornerFractions] = React.useState<CornerFractions | null>(null);
  const [draggingCorner, setDraggingCorner] = React.useState<number | null>(null);
  useEscapeToClose(onClose, !cameraCaptureOpen);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>(true, { returnFocus });

  const currentBoardSize = React.useMemo<BoardSize | null>(() => {
    const size = currentBoard?.length;
    return BOARD_SIZES.includes(size as BoardSize) ? (size as BoardSize) : null;
  }, [currentBoard]);

  const currentBoardStones = React.useMemo<PhotoBoardStone[] | null>(() => {
    if (!currentBoard || !currentBoardSize) return null;
    try {
      return photoBoardStonesFromBoard(currentBoard, currentBoardSize);
    } catch {
      return null;
    }
  }, [currentBoard, currentBoardSize]);

  const currentBoardStoneCount = React.useMemo(
    () => currentBoardStones?.reduce((sum, stone) => sum + (stone ? 1 : 0), 0) ?? 0,
    [currentBoardStones]
  );
  const canUseCurrentBoard = currentBoardStoneCount > 0;

  const playMoveDelta = React.useMemo<PhotoBoardMoveDelta | null>(() => {
    if (!onPlayMove || !currentBoard || !currentPlayer) return null;
    return findPhotoBoardMoveDelta({ currentBoard, boardSize, stones, currentPlayer });
  }, [boardSize, currentBoard, currentPlayer, onPlayMove, stones]);

  const traceDelta = React.useMemo<PhotoBoardDeltaStone[]>(() => {
    if (!currentBoard) return [];
    return computePhotoBoardDelta({ currentBoard, boardSize, stones });
  }, [boardSize, currentBoard, stones]);

  const traceDeltaByIndex = React.useMemo(() => {
    const byIndex = new Map<number, PhotoBoardDeltaStone[]>();
    for (const item of traceDelta) {
      const index = item.y * boardSize + item.x;
      const existing = byIndex.get(index);
      if (existing) existing.push(item);
      else byIndex.set(index, [item]);
    }
    return byIndex;
  }, [boardSize, traceDelta]);

  const deltaCounts = React.useMemo(() => {
    const countsByType = {
      addedBlack: 0,
      addedWhite: 0,
      removedBlack: 0,
      removedWhite: 0,
    };
    for (const item of traceDelta) {
      if (item.type === 'added' && item.player === 'black') countsByType.addedBlack += 1;
      else if (item.type === 'added' && item.player === 'white') countsByType.addedWhite += 1;
      else if (item.type === 'removed' && item.player === 'black') countsByType.removedBlack += 1;
      else if (item.type === 'removed' && item.player === 'white') countsByType.removedWhite += 1;
    }

    return {
      ...countsByType,
      total: traceDelta.length,
    };
  }, [traceDelta]);
  const deltaSummary = React.useMemo(
    () => summarizePhotoBoardDelta(traceDelta, boardSize, 8),
    [boardSize, traceDelta]
  );
  const canCompareCurrentBoard = !!currentBoard && currentBoardSize === boardSize;

  React.useEffect(() => {
    return () => {
      revokeObjectUrl(photoUrlRef.current);
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    void detectCameraAvailability().then((availability) => {
      if (!cancelled) setCameraAvailability(availability);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const mediaDevices = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
    setLiveCameraSupported(typeof mediaDevices?.getUserMedia === 'function');
  }, []);

  const counts = React.useMemo(() => {
    let black = 0;
    let white = 0;
    for (const stone of stones) {
      if (stone === 'black') black += 1;
      else if (stone === 'white') white += 1;
    }
    return { black, white, total: black + white };
  }, [stones]);

  const tracedSetupStones = React.useMemo(
    () =>
      stones.flatMap((stone, index) => {
        if (!stone) return [];
        return [{ x: index % boardSize, y: Math.floor(index / boardSize), player: stone }];
      }),
    [boardSize, stones]
  );

  const canAddToCurrent = !!onAddSetupStones && counts.total > 0 && currentBoardSize === boardSize;
  const canClearBoard = counts.total > 0;
  const canTransformTrace = counts.total > 0;
  const photoAlignmentDisabled = !photoUrl || !photoUnderlay;
  const hasPhotoAlignmentChanges =
    photoZoom !== 1 || photoOffsetX !== 0 || photoOffsetY !== 0 || photoRotation !== 0;
  const cameraUnavailable = cameraAvailability === 'unavailable' && !liveCameraSupported;
  const cameraButtonTitle = cameraUnavailable
    ? t('未偵測到相機', 'No camera detected')
    : t('用相機拍攝棋盤', 'Take board photo with camera');
  const clearBoardTitle = canClearBoard
    ? t('清除所有標記的棋子', 'Clear all traced stones')
    : t('沒有可清除的標記', 'No traced stones to clear');
  const transformTraceTitle = canTransformTrace
    ? t('調整標記盤面的方向', 'Adjust traced board orientation')
    : t('先標記棋子，才能調整方向', 'Trace stones before transforming the board');
  const importBoardTitle = counts.total === 0
    ? t('先標記至少一顆棋子，才能匯入盤面', 'Trace at least one stone to import a board position')
    : komi === null
      ? t('請輸入貼目，才能匯入盤面', 'Enter a komi to import a board position')
      : t('匯入標記的盤面，並開始 AI 分析', 'Import the traced position and start AI analysis');
  const addToCurrentTitle =
    counts.total === 0
      ? t('先標記至少一顆棋子，才能加入目前盤面', 'Trace at least one stone to add it to the current board')
      : currentBoardSize !== boardSize
        ? t(
          `目前盤面是 ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}，不是 ${boardSize}x${boardSize}`,
          `Current board is ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}, not ${boardSize}x${boardSize}`
        )
        : t('把標記的棋子加入目前盤面作為擺子', 'Add traced stones as setup stones on the current board');

  const choosePhoto = React.useCallback((file: File | undefined) => {
    if (!file) return;
    revokeObjectUrl(photoUrlRef.current);
    photoUrlRef.current = null;
    if (!isPhotoBoardImageFile(file)) {
      setPhotoName('');
      setPhotoUrl(null);
      setPhotoError(t('棋盤照片必須是 JPG、PNG、WebP 或 BMP。', 'Board photos must be JPG, PNG, WebP, or BMP.'));
      return;
    }

    const objectUrl = createObjectUrl(file);
    setPhotoError(null);
    if (!objectUrl) {
      setPhotoName('');
      setPhotoUrl(null);
      setPhotoError(t('此瀏覽器無法預覽照片。', 'Photo preview is unavailable in this browser.'));
      return;
    }

    photoUrlRef.current = objectUrl;
    setPhotoName(file.name || t('相機照片', 'Camera photo'));
    setPhotoUrl(objectUrl);
    setPhotoUnderlay(true);
    setPhotoZoom(1);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
    setPhotoRotation(0);
    setAutoTraceStatus(null);
    // Land on the photo you just chose, not on the empty grid beside it. The
    // corner handles come before tracing, and Auto trace lives on this tab too,
    // so the order is choose, align, auto trace, review.
    setMobileTab('photo');
  }, [t]);

  const handlePhotoInputChange = React.useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    choosePhoto(event.target.files?.[0]);
    event.currentTarget.value = '';
  }, [choosePhoto]);

  const openCameraSource = React.useCallback(() => {
    if (liveCameraSupported) {
      setCameraCaptureOpen(true);
      return;
    }
    cameraInputRef.current?.click();
  }, [liveCameraSupported]);

  const handleCameraCapture = React.useCallback((file: File) => {
    setCameraCaptureOpen(false);
    choosePhoto(file);
  }, [choosePhoto]);

  React.useEffect(() => {
    choosePhoto(initialPhotoFile ?? undefined);
  }, [choosePhoto, initialPhotoFile]);

  const updateBoardSize = (next: BoardSize) => {
    if (next === boardSize) return;
    setBoardSize(next);
    setStones((prev) => resizePhotoBoardStones(prev, boardSize, next));
  };

  const setStoneAt = React.useCallback((index: number, value: PhotoBoardStone) => {
    setStones((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      if ((prev[index] ?? null) === value) return prev;
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const traceIndexFromPoint = React.useCallback((clientX: number, clientY: number): number | null => {
    const root = traceBoardRef.current;
    if (!root) return null;
    const target = root.ownerDocument.elementFromPoint(clientX, clientY);
    const point = target?.closest<HTMLElement>('[data-photo-board-point="true"]');
    if (!point || !root.contains(point)) return null;
    const index = Number(point.dataset.photoBoardIndex);
    return Number.isInteger(index) && index >= 0 && index < stones.length ? index : null;
  }, [stones.length]);

  const paintTraceIndex = React.useCallback((index: number) => {
    if (lastTracePaintIndexRef.current === index) return;
    lastTracePaintIndexRef.current = index;
    setStoneAt(index, tracePaintValueRef.current);
  }, [setStoneAt]);

  const setTraceTool = React.useCallback((nextTool: TraceTool) => {
    toolRef.current = nextTool;
    setToolState(nextTool);
  }, []);

  const beginTracePaint = React.useCallback((index: number, target?: HTMLElement, pointerId?: number) => {
    const paintValue = getPhotoBoardTracePaintValue(stones[index] ?? null, toolRef.current);
    isTracePaintingRef.current = true;
    tracePaintValueRef.current = paintValue;
    lastTracePaintIndexRef.current = null;
    paintTraceIndex(index);
    if (target && pointerId !== undefined && target.setPointerCapture) {
      try {
        target.setPointerCapture(pointerId);
      } catch {
        // Pointer capture can fail if the browser has already ended the gesture.
      }
    }
  }, [paintTraceIndex, stones]);

  const endTracePaint = React.useCallback(() => {
    isTracePaintingRef.current = false;
    lastTracePaintIndexRef.current = null;
    window.setTimeout(() => {
      ignoreNextTraceClickRef.current = false;
    }, 0);
  }, []);

  const handleTracePointerMove = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!isTracePaintingRef.current) return;
    const index = traceIndexFromPoint(event.clientX, event.clientY);
    if (index != null) paintTraceIndex(index);
    event.preventDefault();
  }, [paintTraceIndex, traceIndexFromPoint]);

  React.useEffect(() => {
    const stop = () => endTracePaint();
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [endTracePaint]);

  React.useEffect(() => {
    if (cameraCaptureOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextEntryTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const nextTool =
        key === '1' || key === 'b'
          ? 'black'
          : key === '2' || key === 'w'
            ? 'white'
            : key === '3' || key === 'e'
              ? 'erase'
              : null;
      if (!nextTool) return;
      event.preventDefault();
      event.stopPropagation();
      setTraceTool(nextTool);
      setMobileTab('trace');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraCaptureOpen, setTraceTool]);

  const clearBoard = () => setStones(makeEmptyStones(boardSize));

  const useCurrentBoard = () => {
    if (!currentBoardSize || !currentBoardStones || !canUseCurrentBoard) return;
    setBoardSize(currentBoardSize);
    setStones(currentBoardStones);
  };

  const transformTrace = (transform: PhotoBoardTraceTransform) => {
    if (!canTransformTrace) return;
    setStones((prev) => transformPhotoBoardStones(prev, boardSize, transform));
  };

  const swapTraceColors = () => {
    if (!canTransformTrace) return;
    setStones((prev) => swapPhotoBoardStoneColors(prev));
  };

  // A new photo invalidates the old quad; the handles reappear on the sampler's
  // own default rect once the image reports its natural size.
  React.useEffect(() => {
    setPhotoNatural(null);
    setCornerFractions(null);
  }, [photoUrl]);

  const handlePhotoLoad = React.useCallback((event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    setPhotoNatural({ width: img.naturalWidth, height: img.naturalHeight });
    setCornerFractions((current) => current ?? defaultCornerFractions(img.naturalWidth, img.naturalHeight));
  }, []);

  const moveCorner = React.useCallback((index: number, clientX: number, clientY: number) => {
    const img = photoImgRef.current;
    if (!img || !photoNatural) return;
    const rect = img.getBoundingClientRect();
    const next = cornerFractionFromPointer(
      clientX - rect.left,
      clientY - rect.top,
      rect.width,
      rect.height,
      photoNatural.width,
      photoNatural.height
    );
    setCornerFractions((current) => {
      const base = current ?? defaultCornerFractions(photoNatural.width, photoNatural.height);
      const updated = base.map((corner, i) => (i === index ? next : corner)) as unknown as CornerFractions;
      // A drag that would turn the quad inside out is simply not applied, so the
      // handle stops at the last shape that still describes a board.
      return areCornersUsable(updated) ? updated : current;
    });
  }, [photoNatural]);

  const [photoBox, setPhotoBox] = React.useState<{ width: number; height: number } | null>(null);
  React.useEffect(() => {
    const img = photoImgRef.current;
    if (!img) return;
    const update = () => setPhotoBox({ width: img.clientWidth, height: img.clientHeight });
    update();
    const ResizeObserverConstructor = getResizeObserverConstructor();
    const observer = ResizeObserverConstructor ? new ResizeObserverConstructor(update) : null;
    observer?.observe(img);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [photoUrl, photoNatural]);

  const resetCorners = React.useCallback(() => {
    if (!photoNatural) return;
    setCornerFractions(defaultCornerFractions(photoNatural.width, photoNatural.height));
  }, [photoNatural]);

  const formatMokuProgress = React.useCallback((event: MokuProgressEvent) => {
    if (event.stage === 'loading-model') {
      if (event.loaded !== undefined && event.total) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        setMokuDownloadPercent(pct);
        setAutoTraceStatus(
          t(
            `首次下載 AI 辨識模型中…（${pct}%，下載後可離線使用）`,
            `Downloading AI board model... (${pct}%, cached for offline use)`
          )
        );
      } else {
        setMokuDownloadPercent(null);
        setAutoTraceStatus(t('載入 AI 辨識模型中…', 'Loading AI board model...'));
      }
      return;
    }
    setMokuDownloadPercent(null);
    if (event.stage === 'initializing') {
      setAutoTraceStatus(t('初始化 AI 辨識引擎中…', 'Initializing AI recognition engine...'));
    } else {
      setAutoTraceStatus(t('AI 自動辨識棋盤與棋子中…', 'Auto-detecting board and stones...'));
    }
  }, [t]);

  const autoTracePhoto = React.useCallback(async (overrideUrl?: string, useManualCorners = false) => {
    const targetUrl = overrideUrl ?? photoUrl;
    if (!targetUrl) return;
    setIsAutoTracing(true);
    setMokuDownloadPercent(null);
    setAutoTraceStatus(t('AI 自動辨識棋盤與棋子中…', 'Auto-detecting board and stones...'));
    try {
      if (typeof Worker !== 'undefined') {
        try {
          const mokuResult = await recognizePhotoBoardWithMoku(targetUrl, boardSize, {
            sensitivity: autoTraceSensitivity,
            overrideCorners: useManualCorners && cornerFractions && areCornersUsable(cornerFractions)
              ? cornerFractions
              : null,
            onProgress: formatMokuProgress,
          });
          setMokuDownloadPercent(null);
          if (mokuResult.corners) {
            setCornerFractions(mokuResult.corners);
            setStones(mokuResult.stones);
            setMobileTab('trace');
            setAutoTraceStatus(
              mokuResult.total > 0
                ? t(
                  `AI 已自動辨識棋盤與 ${mokuResult.total} 顆棋子，匯入前請先檢查。`,
                  `AI detected the board and ${mokuResult.total} stone${mokuResult.total === 1 ? '' : 's'}. Review before importing.`
                )
                : t(
                  '已偵測到棋盤，但未辨識到棋子。可調高靈敏度或手動標記。',
                  'Board detected, but no stones found. Try higher sensitivity or trace manually.'
                )
            );
            return;
          }
          setShowManualCorners(true);
          setAutoTraceStatus(
            t(
              'AI 未能完整辨識棋盤四角，已開啟「手動調整角點」備援模式。',
              'Could not detect all board corners automatically. Switched to manual corner fallback.'
            )
          );
        } catch (mokuError) {
          console.warn('Moku AI board recognition failed, falling back to classic sampler', mokuError);
          setMokuDownloadPercent(null);
        }
      }

      const corners =
        cornerFractions && photoNatural && areCornersUsable(cornerFractions)
          ? cornersToImagePixels(cornerFractions, photoNatural.width, photoNatural.height)
          : undefined;
      const result = await recognizePhotoBoardFromImageUrl(targetUrl, boardSize, {
        ...getPhotoBoardRecognitionOptionsForSensitivity(autoTraceSensitivity),
        ...(corners ? { corners } : {}),
      });
      setStones(result.stones);
      setMobileTab('trace');
      setShowManualCorners(true);
      setAutoTraceStatus(
        result.total > 0
          ? t(
            `已使用備援模式辨識 ${result.total} 顆棋子，匯入前請先檢查。`,
            `Fallback traced ${result.total} stone${result.total === 1 ? '' : 's'}. Review before importing.`
          )
          : t(
            '沒有偵測到棋子。請調整進階角點後再試，或手動標記。',
            'No stones detected. Adjust corners or trace manually.'
          )
      );
    } catch (error) {
      console.warn('Photo board auto trace failed', error);
      setAutoTraceStatus(t(
        '無法自動辨識這張照片，請開啟進階角點調整或手動標記。',
        'Could not auto trace this photo. Adjust corners or trace manually.'
      ));
    } finally {
      setMokuDownloadPercent(null);
      setIsAutoTracing(false);
    }
  }, [autoTraceSensitivity, boardSize, cornerFractions, formatMokuProgress, photoNatural, photoUrl, t]);

  // 拍照或選取新照片後，自動觸發 Moku AI 辨識，免去手動調整四個角的步驟。
  React.useEffect(() => {
    if (!photoUrl) {
      autoRecognizedUrlRef.current = null;
      return;
    }
    if (typeof Worker === 'undefined') return;
    if (autoRecognizedUrlRef.current === photoUrl) return;
    autoRecognizedUrlRef.current = photoUrl;
    setShowManualCorners(false);
    void autoTracePhoto(photoUrl, false);
  }, [autoTracePhoto, photoUrl]);

  const updateAutoTraceSensitivity = (value: number) => {
    const next = Math.max(0, Math.min(100, Number.isFinite(value) ? value : DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY));
    setAutoTraceSensitivity(next);
    setAutoTraceStatus(null);
  };

  const rotatePhoto = (degrees: number) => {
    if (photoAlignmentDisabled) return;
    setPhotoRotation((current) => (current + degrees + 360) % 360);
  };

  const resetPhotoAlignment = () => {
    setPhotoZoom(1);
    setPhotoOffsetX(0);
    setPhotoOffsetY(0);
    setPhotoRotation(0);
  };

  const importBoard = (analyze: boolean) => {
    if (komi === null) return;
    const sgf = buildPhotoBoardSetupSgf({
      boardSize,
      stones,
      komi,
      nextPlayer,
      sourceName: photoName,
    });
    void onImportSgf(sgf, { analyze });
  };

  const addToCurrent = () => {
    if (!onAddSetupStones || !canAddToCurrent) return;
    void onAddSetupStones(tracedSetupStones, boardSize);
  };

  const playMove = () => {
    if (!onPlayMove || !playMoveDelta) return;
    void onPlayMove(playMoveDelta.x, playMoveDelta.y);
  };

  const stoneLabel = (stone: PhotoBoardStone): string => {
    if (stone === 'black') return t('黑子', 'black');
    if (stone === 'white') return t('白子', 'white');
    return t('空', 'empty');
  };
  const playerLabel = (player: Player): string => (player === 'black' ? t('黑', 'Black') : t('白', 'White'));

  const toolButtonClass = (active: boolean) => [
    'min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
    active
      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
      : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');
  const mobileTabClass = (tab: MobilePhotoBoardTab) => [
    'flex min-h-12 flex-1 items-center justify-center gap-2 border-b-2 px-2 text-sm font-semibold transition-colors',
    mobileTab === tab
      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
      : 'border-transparent text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');
  const deltaChipClass = (tone: 'added' | 'removed' | 'matched' | 'move') => [
    'rounded-full border px-2 py-1 text-[0.6875rem] font-semibold',
    tone === 'added'
      ? 'border-[var(--ui-success)] bg-[var(--ui-success-soft)] text-[var(--ui-success)]'
      : tone === 'removed'
        ? 'border-[var(--ui-danger)] bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]'
        : tone === 'move'
          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
          : 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)]',
  ].join(' ');
  const deltaCountLabel = (type: PhotoBoardDeltaStone['type'], player: Player, count: number) =>
    `${type === 'added' ? '+' : '-'}${player === 'black' ? 'B' : 'W'}: ${count}`;
  const deltaOverlayToggleClass = (active: boolean) => [
    'min-h-11 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 desktop-shell:min-h-8',
    active
      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
      : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
  ].join(' ');
  const traceTransformButtonClass = [
    'min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs font-semibold text-[var(--ui-text-muted)] transition-colors not-disabled:hover:bg-[var(--ui-surface-2)] not-disabled:hover:text-[var(--ui-text)] disabled:cursor-not-allowed disabled:opacity-50',
  ].join(' ');
  const deltaMarkerClass = (type: PhotoBoardDeltaStone['type']) => [
    'pointer-events-none absolute z-20 grid h-4 w-4 place-items-center rounded-full border text-[0.5625rem] font-black leading-none shadow',
    type === 'added'
      ? 'right-0.5 top-0.5 border-[var(--ui-success)] bg-[var(--ui-success)] text-white'
      : 'bottom-0.5 left-0.5 border-[var(--ui-danger)] bg-[var(--ui-danger)] text-white',
  ].join(' ');
  const deltaLegendMarkerClass = (type: PhotoBoardDeltaStone['type']) => [
    'grid h-4 w-4 place-items-center rounded-full border text-[0.5625rem] font-black leading-none shadow-sm',
    type === 'added'
      ? 'border-[var(--ui-success)] bg-[var(--ui-success)] text-white'
      : 'border-[var(--ui-danger)] bg-[var(--ui-danger)] text-white',
  ].join(' ');

  const autoTraceStatusNode = autoTraceStatus ? (
    <span className="basis-full text-xs font-medium text-[var(--ui-text-muted)]" data-photo-board-auto-trace-status="true">
      {autoTraceStatus}
    </span>
  ) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-0 mobile-safe-inset mobile-safe-area-bottom md:p-2 lg:p-4">
      {cameraCaptureOpen && (
        <CameraCaptureModal
          onCapture={handleCameraCapture}
          onClose={() => setCameraCaptureOpen(false)}
        />
      )}
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="ui-panel flex h-full max-h-none w-full max-w-5xl flex-col overflow-hidden rounded-none border shadow-xl md:max-h-[94vh] md:rounded-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-board-title"
      >
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-3 py-2 sm:px-4 sm:py-3">
          <h2 id="photo-board-title" className="text-lg font-semibold text-[var(--ui-text)]">{t('拍照辨識棋盤', 'Photo Board')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label={t('關閉拍照辨識', 'Close photo board')}
            title={t('關閉拍照辨識', 'Close photo board')}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <div className="grid border-b border-[var(--ui-border)] bg-[var(--ui-bar)] md:hidden" data-photo-board-mobile-tabs="true">
          <div className="grid grid-cols-2">
            <button
              type="button"
              className={mobileTabClass('photo')}
              onClick={() => setMobileTab('photo')}
              aria-pressed={mobileTab === 'photo'}
              aria-controls="photo-board-photo-panel"
              data-photo-board-mobile-tab="photo"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">1</span>
              <span>{t('照片', 'Photo')}</span>
              {photoUrl && <span className="rounded-full bg-[var(--ui-success-soft)] px-1.5 py-0.5 text-[0.625rem] text-[var(--ui-success)]">{t('已選', 'set')}</span>}
            </button>
            <button
              type="button"
              className={mobileTabClass('trace')}
              onClick={() => setMobileTab('trace')}
              aria-pressed={mobileTab === 'trace'}
              aria-controls="photo-board-trace-panel"
              data-photo-board-mobile-tab="trace"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">2</span>
              <span>{t('盤面', 'Trace')}</span>
              <span className="rounded-full bg-[var(--ui-surface)] px-1.5 py-0.5 text-[0.625rem] text-[var(--ui-text-muted)]">{counts.total}</span>
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:gap-4 md:p-4 lg:grid-cols-[minmax(260px,0.75fr)_minmax(360px,1fr)]">
          <section
            id="photo-board-photo-panel"
            className={[mobileTab === 'photo' ? 'space-y-3' : 'hidden space-y-3 md:block'].join(' ')}
            data-photo-board-panel="photo"
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                onClick={openCameraSource}
                disabled={cameraUnavailable}
                aria-label={cameraUnavailable
                  ? t('未偵測到可拍照的相機', 'No camera detected for board photo')
                  : t('用相機拍攝棋盤', 'Take board photo with camera')}
                title={cameraButtonTitle}
                data-photo-board-camera-state={cameraAvailability}
                data-photo-board-live-camera={liveCameraSupported}
              >
                <span className="flex items-center justify-center gap-2">
                  <FaCamera /> {cameraUnavailable ? t('無相機', 'No camera') : t('拍照', 'Camera')}
                </span>
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
                onClick={() => galleryInputRef.current?.click()}
                aria-label={t('選擇棋盤照片檔案', 'Choose board photo file')}
                title={t('選擇棋盤照片檔案', 'Choose board photo file')}
              >
                <span className="flex items-center justify-center gap-2"><FaFolderOpen /> {t('選擇照片', 'Photo')}</span>
              </button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhotoInputChange}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept={PHOTO_BOARD_IMAGE_ACCEPT}
                className="hidden"
                onChange={handlePhotoInputChange}
              />
            </div>
            {cameraUnavailable && (
              <div
                className="rounded-lg border border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] px-3 py-2 text-xs font-medium text-[var(--ui-warning)]"
                data-photo-board-camera-unavailable="true"
              >
                {t('未偵測到相機。', 'No camera detected.')}
              </div>
            )}

            <div className="overflow-hidden rounded-lg border border-[var(--ui-border)] bg-black/20">
              {photoUrl ? (
                <div className="relative" data-photo-board-aligner="true">
                  <img
                    ref={photoImgRef}
                    src={photoUrl}
                    alt={photoName || t('棋盤照片', 'Board photo')}
                    onLoad={handlePhotoLoad}
                    className="h-auto max-h-[42dvh] w-full object-contain"
                  />
                  {showManualCorners && cornerFractions && photoNatural && photoBox ? (
                    <>
                      {/* The quad, so the alignment is readable at a glance
                          rather than only through the four dots. */}
                      <svg
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        aria-hidden="true"
                      >
                        <polygon
                          points={cornerFractions
                            .map((corner) => {
                              const point = cornerFractionToElementPoint(
                                corner,
                                photoBox.width,
                                photoBox.height,
                                photoNatural.width,
                                photoNatural.height
                              );
                              return `${point.x},${point.y}`;
                            })
                            .join(' ')}
                          fill="rgba(56,189,248,0.12)"
                          stroke="rgb(56,189,248)"
                          strokeWidth={2}
                        />
                      </svg>
                      {cornerFractions.map((corner, index) => {
                        const point = cornerFractionToElementPoint(
                          corner,
                          photoBox.width,
                          photoBox.height,
                          photoNatural.width,
                          photoNatural.height
                        );
                        return (
                          <button
                            key={CORNER_LABELS[index]}
                            type="button"
                            /* 44px of grab area with an 18px dot inside it: the
                               dot has to stay small enough to see the
                               intersection under it, and the target big enough
                               to hit with a thumb. */
                            className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
                            style={{ left: point.x, top: point.y, touchAction: 'none' }}
                            data-photo-board-corner={index}
                            aria-label={t(`${CORNER_NAMES_ZH[index]}角點`, `${CORNER_LABELS[index]} board corner`)}
                            onPointerDown={(event) => {
                              event.preventDefault();
                              // Capture keeps the drag alive when the pointer
                              // leaves the 44px target, which it does almost at
                              // once. It throws if the pointer is already gone.
                              try {
                                event.currentTarget.setPointerCapture(event.pointerId);
                              } catch {
                                // Drag still works, it just ends at the edge.
                              }
                              setDraggingCorner(index);
                            }}
                            onPointerMove={(event) => {
                              if (draggingCorner !== index) return;
                              moveCorner(index, event.clientX, event.clientY);
                            }}
                            onPointerUp={(event) => {
                              try {
                                event.currentTarget.releasePointerCapture(event.pointerId);
                              } catch {
                                // Already released.
                              }
                              setDraggingCorner(null);
                            }}
                            onPointerCancel={() => setDraggingCorner(null)}
                            onKeyDown={(event) => {
                              const step = event.shiftKey ? 0.05 : 0.005;
                              const deltas: Record<string, [number, number]> = {
                                ArrowLeft: [-step, 0],
                                ArrowRight: [step, 0],
                                ArrowUp: [0, -step],
                                ArrowDown: [0, step],
                              };
                              const delta = deltas[event.key];
                              if (!delta) return;
                              event.preventDefault();
                              event.stopPropagation();
                              const rect = photoImgRef.current?.getBoundingClientRect();
                              if (!rect) return;
                              const next = cornerFractionToElementPoint(
                                { x: corner.x + delta[0], y: corner.y + delta[1] },
                                photoBox.width,
                                photoBox.height,
                                photoNatural.width,
                                photoNatural.height
                              );
                              moveCorner(index, rect.left + next.x, rect.top + next.y);
                            }}
                          >
                            <span className="pointer-events-none block h-[18px] w-[18px] rounded-full border-2 border-white bg-sky-400 shadow" />
                          </button>
                        );
                      })}
                    </>
                  ) : null}
                </div>
              ) : (
                <div
                  className="grid aspect-video place-items-center bg-[var(--ui-surface)] text-sm ui-text-muted md:aspect-[4/3]"
                  data-photo-board-empty-source="true"
                >
                  <div className="grid place-items-center gap-2 text-center">
                    <FaCamera size={28} aria-hidden="true" />
                    <span>{t('尚未選擇棋盤照片', 'No board photo selected')}</span>
                  </div>
                </div>
              )}
            </div>
            {photoError && (
              <div
                id="photo-board-photo-error"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-[var(--ui-danger)]"
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                data-photo-board-photo-error="true"
              >
                <span className="sr-only">{t('錯誤：', 'Error: ')}</span>
                {photoError}
              </div>
            )}
            {photoUrl && showManualCorners && cornerFractions ? (
              <p className="text-xs ui-text-muted" data-photo-board-corner-hint="true">
                {t(
                  '進階備援模式：將四個角點拖到棋盤外框線上，再按「重新辨識」。',
                  "Advanced fallback: drag the four corners onto the board's outside lines, then run Auto trace."
                )}
              </p>
            ) : null}
            {mokuDownloadPercent !== null && (
              <div className="space-y-1" data-photo-board-download-progress="true">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ui-surface-2)]">
                  <div
                    className="h-full rounded-full bg-[var(--ui-accent)] transition-[width] duration-150"
                    style={{ width: `${mokuDownloadPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Auto trace lives here, on the photo step, so it is reachable
                straight after choosing the photo. */}
            <div className="flex flex-wrap items-center gap-2" data-photo-board-auto-row="true">
              <button
                type="button"
                className="min-h-11 flex-1 rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 py-2 text-sm font-semibold text-[var(--ui-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!photoUrl || isAutoTracing}
                onClick={() => void autoTracePhoto(undefined, showManualCorners)}
                title={photoUrl
                  ? t('使用 AI 自動辨識棋盤區域與黑白棋子', 'Auto-detect board and stones with AI')
                  : t('請先選擇棋盤照片', 'Choose a board photo before auto tracing')}
                data-photo-board-auto-trace="true"
              >
                <span className="inline-flex items-center gap-2">
                  <FaMagic aria-hidden="true" /> {isAutoTracing ? t('辨識中…', 'Tracing...') : t('重新自動辨識', 'Auto trace')}
                </span>
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!photoUrl || !photoNatural}
                onClick={() => setShowManualCorners((prev) => !prev)}
                aria-expanded={showManualCorners}
                title={t('展開或收合手動四角調整備援工具', 'Toggle manual 4-corner fallback alignment')}
                data-photo-board-toggle-corners="true"
              >
                {showManualCorners ? t('隱藏手動角點', 'Hide corners') : t('進階：手動調整角點', 'Manual corners')}
              </button>
              {showManualCorners && (
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!photoUrl || !photoNatural}
                  onClick={resetCorners}
                  title={t('把四個角點放回原本的位置', 'Put the four board corners back where they started')}
                  data-photo-board-reset-corners="true"
                >
                  {t('重設角點', 'Reset corners')}
                </button>
              )}
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)]">
                <span>{t('靈敏度', 'Sensitivity')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={autoTraceSensitivity}
                  onChange={(event) => updateAutoTraceSensitivity(Number.parseInt(event.target.value || '0', 10))}
                  className="min-h-11 w-28 accent-[var(--ui-accent)]"
                  aria-label={t('自動辨識靈敏度', 'Auto trace sensitivity')}
                  title={t(
                    '數值越低，越不會誤判弱的棋子；數值越高，會找出更多候選點',
                    'Lower detects fewer weak stones; higher detects more candidates'
                  )}
                  data-photo-board-auto-trace-sensitivity="true"
                />
                <span className="w-8 text-right text-xs ui-text-faint" data-photo-board-auto-trace-sensitivity-value="true">
                  {autoTraceSensitivity}%
                </span>
              </label>
              {autoTraceStatusNode}
            </div>

            <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-xs">
              <span className="font-semibold text-[var(--ui-text-muted)]">{t('來源', 'Source')}</span>
              {photoUrl && photoName ? (
                <span className="ml-2 min-w-0 truncate font-mono text-[var(--ui-text)]" title={photoName} data-photo-board-source-name="true">
                  {photoName}
                </span>
              ) : (
                <span className="ml-2 text-[var(--ui-text-faint)]">{t('未選擇', 'None')}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-sm">
                <span className="ui-text-muted">{t('棋盤', 'Board')}</span>
                <select
                  value={boardSize}
                  onChange={(event) => updateBoardSize(Number(event.target.value) as BoardSize)}
                  className="min-h-11 w-full rounded-lg border ui-input px-3 py-2 text-[var(--ui-text)]"
                >
                  {BOARD_SIZES.map((size) => (
                    <option key={size} value={size}>{size}x{size}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="ui-text-muted">{t('貼目', 'Komi')}</span>
                <input
                  type="number"
                  step="0.5"
                  value={komiText}
                  onChange={(event) => setKomiText(event.target.value)}
                  aria-invalid={komi === null}
                  className="min-h-11 w-full rounded-lg border ui-input px-3 py-2 text-[var(--ui-text)]"
                />
                {komi === null && (
                  <span className="block text-[0.6875rem] text-[var(--ui-danger)]">{t('請輸入貼目，例如 6.5。', 'Enter a komi, such as 6.5.')}</span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('下一手顏色', 'Next player')}>
              {(['black', 'white'] as Player[]).map((player) => (
                <button
                  key={player}
                  type="button"
                  aria-pressed={nextPlayer === player}
                  className={toolButtonClass(nextPlayer === player)}
                  onClick={() => setNextPlayer(player)}
                >
                  {player === 'black' ? t('黑下一手', 'Black next') : t('白下一手', 'White next')}
                </button>
              ))}
            </div>
          </section>

          <section
            id="photo-board-trace-panel"
            className={[mobileTab === 'trace' ? 'min-w-0 space-y-3' : 'hidden min-w-0 space-y-3 md:block'].join(' ')}
            data-photo-board-panel="trace"
          >
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={t('標記工具', 'Trace tool')}>
              <button
                type="button"
                aria-pressed={tool === 'black'}
                className={toolButtonClass(tool === 'black')}
                onClick={() => setTraceTool('black')}
                title={t('標記黑子（1 或 B）', 'Trace black stones (1, B)')}
                aria-keyshortcuts="1 B"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full bg-black ring-1 ring-white/30" aria-hidden="true" /> {t('黑子', 'Black')}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={tool === 'white'}
                className={toolButtonClass(tool === 'white')}
                onClick={() => setTraceTool('white')}
                title={t('標記白子（2 或 W）', 'Trace white stones (2, W)')}
                aria-keyshortcuts="2 W"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full bg-white ring-1 ring-black/25" aria-hidden="true" /> {t('白子', 'White')}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={tool === 'erase'}
                className={toolButtonClass(tool === 'erase')}
                onClick={() => setTraceTool('erase')}
                title={t('清除標記（3 或 E）', 'Erase traced stones (3, E)')}
                aria-keyshortcuts="3 E"
              >
                <span className="inline-flex items-center gap-2"><FaEraser /> {t('橡皮擦', 'Erase')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canUseCurrentBoard}
                onClick={useCurrentBoard}
                title={
                  canUseCurrentBoard
                    ? t(
                      `把目前盤面的 ${currentBoardStoneCount} 顆棋子複製到標記格`,
                      `Copy ${currentBoardStoneCount} current stone${currentBoardStoneCount === 1 ? '' : 's'} into the trace grid`
                    )
                    : t('目前盤面沒有棋子', 'No current stones to copy')
                }
              >
                <span className="inline-flex items-center gap-2">
                  <FaLayerGroup aria-hidden="true" /> {t('沿用目前盤面', 'Use current')}
                </span>
              </button>
              {currentBoardStoneCount > 0 && (
                <span className="text-xs font-medium text-[var(--ui-text-muted)]">
                  {t(`目前盤面有 ${currentBoardStoneCount} 顆棋子`, `${currentBoardStoneCount} current stone${currentBoardStoneCount === 1 ? '' : 's'}`)}
                </span>
              )}
              {autoTraceStatus ? (
                <span className="basis-full text-xs font-medium text-[var(--ui-text-muted)]" data-photo-board-auto-trace-status-copy="true">
                  {autoTraceStatus}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('標記盤面方向', 'Trace board transforms')}>
              <button
                type="button"
                className={traceTransformButtonClass}
                disabled={!canTransformTrace}
                onClick={() => transformTrace('rotate-left')}
                title={transformTraceTitle}
                aria-label={t('標記盤面向左轉', 'Rotate traced board left')}
                data-photo-board-transform="rotate-left"
              >
                <span className="inline-flex items-center gap-1.5"><FaUndo aria-hidden="true" /> {t('左轉', 'Rotate L')}</span>
              </button>
              <button
                type="button"
                className={traceTransformButtonClass}
                disabled={!canTransformTrace}
                onClick={() => transformTrace('rotate-right')}
                title={transformTraceTitle}
                aria-label={t('標記盤面向右轉', 'Rotate traced board right')}
                data-photo-board-transform="rotate-right"
              >
                <span className="inline-flex items-center gap-1.5"><FaRedo aria-hidden="true" /> {t('右轉', 'Rotate R')}</span>
              </button>
              <button
                type="button"
                className={traceTransformButtonClass}
                disabled={!canTransformTrace}
                onClick={() => transformTrace('flip-horizontal')}
                title={transformTraceTitle}
                aria-label={t('標記盤面水平翻轉', 'Flip traced board horizontally')}
                data-photo-board-transform="flip-horizontal"
              >
                <span className="inline-flex items-center gap-1.5"><FaArrowsAltH aria-hidden="true" /> {t('水平翻', 'Flip H')}</span>
              </button>
              <button
                type="button"
                className={traceTransformButtonClass}
                disabled={!canTransformTrace}
                onClick={() => transformTrace('flip-vertical')}
                title={transformTraceTitle}
                aria-label={t('標記盤面垂直翻轉', 'Flip traced board vertically')}
                data-photo-board-transform="flip-vertical"
              >
                <span className="inline-flex items-center gap-1.5"><FaArrowsAltV aria-hidden="true" /> {t('垂直翻', 'Flip V')}</span>
              </button>
              <button
                type="button"
                className={traceTransformButtonClass}
                disabled={!canTransformTrace}
                onClick={swapTraceColors}
                title={canTransformTrace
                  ? t('交換標記的黑白棋子', 'Swap traced black and white stones')
                  : t('先標記棋子，才能交換顏色', 'Trace stones before swapping colors')}
                aria-label={t('交換標記棋子顏色', 'Swap traced stone colors')}
                data-photo-board-transform="swap-colors"
              >
                <span className="inline-flex items-center gap-1.5"><FaExchangeAlt aria-hidden="true" /> {t('換色', 'Swap')}</span>
              </button>
            </div>

            {currentBoard && (
              <div
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2"
                data-photo-board-delta-summary="true"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-[0.6875rem] font-semibold uppercase tracking-wide ui-text-faint">
                    {t('與目前盤面的差異', 'Current diff')}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-xs ui-text-faint">
                      {canCompareCurrentBoard
                        ? t(`${deltaCounts.total} 處變更`, `${deltaCounts.total} change${deltaCounts.total === 1 ? '' : 's'}`)
                        : t('棋盤大小不同', 'Size mismatch')}
                    </div>
                    <button
                      type="button"
                      className={deltaOverlayToggleClass(showDeltaOverlay)}
                      onClick={() => setShowDeltaOverlay((value) => !value)}
                      disabled={!canCompareCurrentBoard || deltaCounts.total === 0}
                      aria-pressed={showDeltaOverlay}
                      title={showDeltaOverlay ? t('隱藏差異標記', 'Hide diff markers') : t('顯示差異標記', 'Show diff markers')}
                      data-photo-board-delta-toggle="true"
                    >
                      {t(`疊層${showDeltaOverlay ? '開' : '關'}`, `Overlay ${showDeltaOverlay ? 'on' : 'off'}`)}
                    </button>
                  </div>
                </div>
                {canCompareCurrentBoard ? (
                  <div className="grid gap-2">
                    <div
                      className="flex flex-wrap items-center gap-2 text-[0.6875rem] font-medium text-[var(--ui-text-muted)]"
                      aria-label={t('拍照辨識差異圖例', 'Photo board diff legend')}
                      data-photo-board-delta-legend="true"
                    >
                      <span className="inline-flex items-center gap-1">
                        <span className={deltaLegendMarkerClass('added')} aria-hidden="true">+</span>
                        {t('標記多出的棋子', 'Added in trace')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className={deltaLegendMarkerClass('removed')} aria-hidden="true">-</span>
                        {t('標記缺少的棋子', 'Missing from trace')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {deltaCounts.total === 0 && (
                        <span className={deltaChipClass('matched')}>{t('一致', 'Matched')}</span>
                      )}
                      {deltaCounts.addedBlack > 0 && (
                        <span className={deltaChipClass('added')}>{deltaCountLabel('added', 'black', deltaCounts.addedBlack)}</span>
                      )}
                      {deltaCounts.addedWhite > 0 && (
                        <span className={deltaChipClass('added')}>{deltaCountLabel('added', 'white', deltaCounts.addedWhite)}</span>
                      )}
                      {deltaCounts.removedBlack > 0 && (
                        <span className={deltaChipClass('removed')}>{deltaCountLabel('removed', 'black', deltaCounts.removedBlack)}</span>
                      )}
                      {deltaCounts.removedWhite > 0 && (
                        <span className={deltaChipClass('removed')}>{deltaCountLabel('removed', 'white', deltaCounts.removedWhite)}</span>
                      )}
                      {playMoveDelta && (
                        <span className={deltaChipClass('move')}>
                          {t(
                            `落子 ${playMoveDelta.player === 'black' ? '黑' : '白'} ${gtpPoint(playMoveDelta.y * boardSize + playMoveDelta.x, boardSize)}`,
                            `Move ${playMoveDelta.player === 'black' ? 'B' : 'W'} ${gtpPoint(playMoveDelta.y * boardSize + playMoveDelta.x, boardSize)}`
                          )}
                        </span>
                      )}
                    </div>
                    {deltaSummary.items.length > 0 && (
                      <div
                        className="flex flex-wrap gap-1"
                        aria-label={t('變更的交叉點', 'Changed intersections')}
                        data-photo-board-delta-list="true"
                      >
                        {deltaSummary.items.map((item, index) => (
                          <span
                            key={`${item.type}-${item.player}-${item.x}-${item.y}-${index}`}
                            className={deltaChipClass(item.type)}
                            title={t(
                              `${item.type === 'added' ? '多出' : '缺少'}${item.player === 'black' ? '黑' : '白'}子於 ${item.pointLabel}`,
                              `${item.type === 'added' ? 'Added' : 'Removed'} ${item.player} at ${item.pointLabel}`
                            )}
                            data-photo-board-delta-list-item={item.type}
                            data-photo-board-delta-list-player={item.player}
                          >
                            {item.label}
                          </span>
                        ))}
                        {deltaSummary.hiddenCount > 0 && (
                          <span className={deltaChipClass('matched')} data-photo-board-delta-list-more="true">
                            {t(`另 ${deltaSummary.hiddenCount} 處`, `+${deltaSummary.hiddenCount} more`)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--ui-text-muted)]">
                    {t(
                      `目前盤面為 ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}。`,
                      `Current board is ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}.`
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--ui-text)] desktop-shell:min-h-6">
                  <input
                    type="checkbox"
                    checked={!!photoUrl && photoUnderlay}
                    disabled={!photoUrl}
                    onChange={(event) => setPhotoUnderlay(event.target.checked)}
                    className="h-4 w-4 accent-[var(--ui-accent)] disabled:opacity-50"
                  />
                  {t('照片疊在格線下', 'Photo under grid')}
                </label>
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <span className="ui-text-muted">{t('縮放方式', 'Fit')}</span>
                  <select
                    value={photoFit}
                    onChange={(event) => setPhotoFit(event.target.value as PhotoFit)}
                    disabled={!photoUrl || !photoUnderlay}
                    className="min-h-11 ui-input rounded border px-2 py-1 text-sm text-[var(--ui-text)] disabled:opacity-50 desktop-shell:min-h-0"
                    aria-label={t('照片疊層縮放方式', 'Photo underlay fit')}
                  >
                    <option value="cover">{t('填滿', 'Cover')}</option>
                    <option value="contain">{t('完整顯示', 'Contain')}</option>
                  </select>
                </label>
              </div>
              <label className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_3rem] items-center gap-2 text-xs">
                <span className="ui-text-muted">{t('透明度', 'Opacity')}</span>
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={photoOpacity}
                  disabled={!photoUrl || !photoUnderlay}
                  onChange={(event) => setPhotoOpacity(Number(event.target.value))}
                  className="h-11 w-full accent-[var(--ui-accent)] disabled:opacity-50 lg:h-6"
                  aria-label={t('照片疊層透明度', 'Photo underlay opacity')}
                />
                <span className="text-right font-mono text-[var(--ui-text-muted)]">
                  {Math.round(photoOpacity * 100)}%
                </span>
              </label>
              <div className="mt-3 grid gap-2" data-photo-board-photo-align="true">
                <label className="grid grid-cols-[auto_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
                  <span className="ui-text-muted">{t('縮放', 'Zoom')}</span>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={photoZoom}
                    disabled={photoAlignmentDisabled}
                    onChange={(event) => setPhotoZoom(Number(event.target.value))}
                    className="h-11 w-full accent-[var(--ui-accent)] disabled:opacity-50 lg:h-6"
                    aria-label={t('照片疊層縮放', 'Photo underlay zoom')}
                    data-photo-board-photo-zoom="true"
                  />
                  <span className="text-right font-mono text-[var(--ui-text-muted)]">
                    {photoZoom.toFixed(2)}x
                  </span>
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="grid grid-cols-[auto_minmax(0,1fr)_3rem] items-center gap-2 text-xs">
                    <span className="ui-text-muted">{t('水平', 'X')}</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={photoOffsetX}
                      disabled={photoAlignmentDisabled}
                      onChange={(event) => setPhotoOffsetX(Number(event.target.value))}
                      className="h-11 w-full accent-[var(--ui-accent)] disabled:opacity-50 lg:h-6"
                      aria-label={t('照片疊層水平位置', 'Photo underlay horizontal position')}
                      data-photo-board-photo-offset-x="true"
                    />
                    <span className="text-right font-mono text-[var(--ui-text-muted)]">
                      {photoOffsetX}%
                    </span>
                  </label>
                  <label className="grid grid-cols-[auto_minmax(0,1fr)_3rem] items-center gap-2 text-xs">
                    <span className="ui-text-muted">{t('垂直', 'Y')}</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      step={1}
                      value={photoOffsetY}
                      disabled={photoAlignmentDisabled}
                      onChange={(event) => setPhotoOffsetY(Number(event.target.value))}
                      className="h-11 w-full accent-[var(--ui-accent)] disabled:opacity-50 lg:h-6"
                      aria-label={t('照片疊層垂直位置', 'Photo underlay vertical position')}
                      data-photo-board-photo-offset-y="true"
                    />
                    <span className="text-right font-mono text-[var(--ui-text-muted)]">
                      {photoOffsetY}%
                    </span>
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={traceTransformButtonClass}
                    disabled={photoAlignmentDisabled}
                    onClick={() => rotatePhoto(-90)}
                    title={t('將照片疊層向左轉', 'Rotate photo underlay left')}
                    aria-label={t('將照片疊層向左轉', 'Rotate photo underlay left')}
                    data-photo-board-photo-rotate="left"
                  >
                    <span className="inline-flex items-center gap-1.5"><FaUndo aria-hidden="true" /> {t('左轉', 'Rotate L')}</span>
                  </button>
                  <button
                    type="button"
                    className={traceTransformButtonClass}
                    disabled={photoAlignmentDisabled}
                    onClick={() => rotatePhoto(90)}
                    title={t('將照片疊層向右轉', 'Rotate photo underlay right')}
                    aria-label={t('將照片疊層向右轉', 'Rotate photo underlay right')}
                    data-photo-board-photo-rotate="right"
                  >
                    <span className="inline-flex items-center gap-1.5"><FaRedo aria-hidden="true" /> {t('右轉', 'Rotate R')}</span>
                  </button>
                  <button
                    type="button"
                    className={traceTransformButtonClass}
                    disabled={photoAlignmentDisabled || !hasPhotoAlignmentChanges}
                    onClick={resetPhotoAlignment}
                    title={t('重設照片疊層對齊', 'Reset photo underlay alignment')}
                    aria-label={t('重設照片疊層對齊', 'Reset photo underlay alignment')}
                    data-photo-board-photo-reset="true"
                  >
                    {t('重設', 'Reset')}
                  </button>
                  <span
                    className="ml-auto text-xs font-mono text-[var(--ui-text-muted)]"
                    data-photo-board-photo-rotation="true"
                  >
                    {photoRotation}°
                  </span>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-[min(78vh,640px)] rounded-lg border border-[var(--ui-border)] bg-[#c89a55] p-2 shadow-inner">
              <div
                className="relative overflow-hidden rounded border border-black/35 bg-[#d7ad68]"
                aria-label={t(`${boardSize}×${boardSize} 標記棋盤`, `${boardSize} by ${boardSize} trace board`)}
              >
                {photoUrl && photoUnderlay && (
                  <img
                    src={photoUrl}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    style={{
                      opacity: photoOpacity,
                      objectFit: photoFit,
                      objectPosition: `${50 + photoOffsetX}% ${50 + photoOffsetY}%`,
                      transform: `scale(${photoZoom}) rotate(${photoRotation}deg)`,
                      transformOrigin: 'center',
                    }}
                  />
                )}
                <div
                  ref={traceBoardRef}
                  className="relative z-10 grid"
                  style={{ gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))` }}
                  onPointerMove={handleTracePointerMove}
                  onPointerUp={endTracePaint}
                  onPointerCancel={endTracePaint}
                  onPointerLeave={endTracePaint}
                  data-photo-board-trace-grid="true"
                >
                  {stones.map((stone, index) => {
                    const deltaOverlay = traceDeltaByIndex.get(index) ?? [];
                    return (
                      <button
                        key={`${boardSize}-${index}`}
                        type="button"
                        data-photo-board-point="true"
                        data-photo-board-index={index}
                        className={[
                          'relative aspect-square touch-none select-none border border-black/25 focus:z-10 focus:outline-none focus:ring-2 focus:ring-[var(--ui-accent)]',
                          photoUrl && photoUnderlay
                            ? 'bg-[#d7ad68]/45 hover:bg-[#e5bd78]/60'
                            : 'bg-[#d7ad68] hover:bg-[#e5bd78]',
                        ].join(' ')}
                        onPointerDown={(event) => {
                          if (event.button !== 0) return;
                          event.preventDefault();
                          const activeElement = event.currentTarget.ownerDocument.activeElement;
                          if (activeElement instanceof HTMLElement && activeElement !== event.currentTarget) {
                            activeElement.blur();
                          }
                          event.currentTarget.focus({ preventScroll: true });
                          ignoreNextTraceClickRef.current = true;
                          beginTracePaint(index, event.currentTarget, event.pointerId);
                        }}
                        onClick={() => {
                          if (ignoreNextTraceClickRef.current) {
                            ignoreNextTraceClickRef.current = false;
                            return;
                          }
                          setStoneAt(index, getPhotoBoardTracePaintValue(stones[index] ?? null, toolRef.current));
                        }}
                        aria-label={`${gtpPoint(index, boardSize)} ${stoneLabel(stone)}`}
                      >
                        {stone && (
                          <span
                            aria-hidden="true"
                            className={[
                              'absolute left-1/2 top-1/2 block h-[72%] w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md',
                              stone === 'black'
                                ? 'bg-gradient-to-br from-zinc-700 to-black'
                                : 'bg-gradient-to-br from-white to-zinc-200 ring-1 ring-black/20',
                            ].join(' ')}
                          />
                        )}
                        {showDeltaOverlay && deltaOverlay.length > 0 && (
                          <span
                            aria-hidden="true"
                            data-photo-board-delta-overlay={deltaOverlay.map((item) => item.type).join(' ')}
                          >
                            {deltaOverlay.map((item) => (
                              <span
                                key={`${item.type}-${item.player}`}
                                className={deltaMarkerClass(item.type)}
                                data-photo-board-delta-marker={item.type}
                                data-photo-board-delta-player={item.player}
                              >
                                {item.type === 'added' ? '+' : '-'}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-[var(--ui-surface)] px-2 py-2">
                <div className="text-[0.6875rem] uppercase tracking-wide ui-text-faint">{t('黑', 'Black')}</div>
                <div className="text-sm font-semibold">{counts.black}</div>
              </div>
              <div className="rounded-lg bg-[var(--ui-surface)] px-2 py-2">
                <div className="text-[0.6875rem] uppercase tracking-wide ui-text-faint">{t('白', 'White')}</div>
                <div className="text-sm font-semibold">{counts.white}</div>
              </div>
              <div className="rounded-lg bg-[var(--ui-surface)] px-2 py-2">
                <div className="text-[0.6875rem] uppercase tracking-wide ui-text-faint">{t('合計', 'Total')}</div>
                <div className="text-sm font-semibold">{counts.total}</div>
              </div>
            </div>
          </section>
        </div>

        <div
          className="ui-bar grid grid-cols-2 gap-2 border-t border-[var(--ui-border)] px-3 py-2 sm:px-4 sm:py-3 md:flex md:flex-wrap md:items-center md:justify-between"
          data-photo-board-footer="true"
          data-photo-board-empty={counts.total === 0 ? 'true' : 'false'}
        >
          <button
            type="button"
            className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text-muted)] not-disabled:hover:bg-[var(--ui-surface-2)] not-disabled:hover:text-[var(--ui-text)] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canClearBoard}
            onClick={clearBoard}
            title={clearBoardTitle}
            data-photo-board-clear="true"
          >
            <span className="inline-flex items-center gap-2"><FaTrash /> {t('清除', 'Clear')}</span>
          </button>
          <div className="contents md:flex md:flex-wrap md:items-center md:justify-end md:gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] hover:bg-[var(--ui-surface-2)]"
              onClick={onClose}
            >
              {t('取消', 'Cancel')}
            </button>
            {onPlayMove && (
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!playMoveDelta}
                onClick={playMove}
                title={
                  playMoveDelta
                    ? t(
                      `以${playerLabel(playMoveDelta.player)}下在 ${gtpPoint(playMoveDelta.y * boardSize + playMoveDelta.x, boardSize)}`,
                      `Play ${playMoveDelta.player} at ${gtpPoint(playMoveDelta.y * boardSize + playMoveDelta.x, boardSize)}`
                    )
                    : t('只標記一顆輪到的顏色棋子，即可當成一手下出', 'Trace exactly one next-player stone to play it as a move')
                }
              >
                <span className="inline-flex items-center gap-2">
                  <FaPlay aria-hidden="true" /> {t('下這一手', 'Play Move')}
                </span>
              </button>
            )}
            {onAddSetupStones && (
              <button
                type="button"
                className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text)] not-disabled:hover:bg-[var(--ui-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canAddToCurrent}
                onClick={addToCurrent}
                title={addToCurrentTitle}
              >
                <span className="inline-flex items-center gap-2">
                  <FaLayerGroup aria-hidden="true" /> {t('加入目前盤面', 'Add to Current')}
                </span>
              </button>
            )}
            {/* Always rendered, even before any stone is traced: a disabled
                button with a reason is what tells the user where the analysis
                starts. The footer CSS used to hide disabled buttons in the
                empty state, which left only Cancel on screen. */}
            <button
              type="button"
              className="col-span-2 min-h-11 rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 py-2 text-sm font-semibold text-[var(--ui-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50 md:col-span-1"
              disabled={counts.total === 0 || komi === null}
              onClick={() => importBoard(true)}
              title={importBoardTitle}
              data-photo-board-import="true"
              data-photo-board-import-mode="analyze"
            >
              <span className="inline-flex items-center gap-2">
                <FaPlay aria-hidden="true" /> {t('匯入並分析', 'Import & analyze')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

PhotoBoardModal.displayName = 'PhotoBoardModal';
