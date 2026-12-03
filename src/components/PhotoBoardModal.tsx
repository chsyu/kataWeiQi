import React from 'react';
import { FaCamera, FaEraser, FaFolderOpen, FaTimes, FaTrash } from 'react-icons/fa';
import type { BoardSize, BoardState, Player } from '../types';
import { BOARD_SIZES } from '../utils/boardSize';
import { parseKomiInput } from '../utils/komiInput';
import {
  PHOTO_BOARD_IMAGE_ACCEPT,
  buildPhotoBoardSetupSgf,
  getPhotoBoardTracePaintValue,
  isPhotoBoardImageFile,
  resizePhotoBoardStones,
  type PhotoBoardStone,
  type PhotoBoardTraceTool,
} from '../utils/photoBoard';
import {
  clearMokuInferenceCache,
  getCachedMokuRawDetections,
  recognizePhotoBoardWithMoku,
  refilterCachedMokuRecognition,
  remapCachedMokuStones,
  type MokuProgressEvent,
} from '../utils/mokuClient';
import {
  MOKU_DEFAULT_SENSITIVITY,
  stoneThresholdFromSensitivity,
} from '../utils/mokuPostprocess';
import {
  DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY,
  getPhotoBoardRecognitionOptionsForSensitivity,
  recognizePhotoBoardFromImageUrl,
} from '../utils/photoBoardRecognition';
import { createObjectUrl, revokeObjectUrl } from '../utils/objectUrl';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { isTextEntryTarget } from '../utils/keyboardTarget';
import { detectCameraAvailability, type CameraAvailability } from '../utils/cameraAvailability';
import { resolveUiLanguage } from '../utils/uiText';
import { useGameStore } from '../store/gameStore';
import {
  areCornersUsable,
  cornersToImagePixels,
  defaultCornerFractions,
  type CornerFractions,
} from '../utils/photoBoardCorners';
import {
  BOARD_CORNER_PLACEMENTS,
  expandPlacedStonesToGrid,
  guessCornerFromPartialStones,
  mapPartialStonesToFullBoard,
  regionFromPlacedStones,
  PARTIAL_TARGET_FULL_SIZE,
  type BoardCornerPlacement,
} from '../utils/partialBoardPlacement';
import { PARTIAL_SCAN_SIZES } from '../utils/estimatePartialBoardSize';
import {
  cancelFullBoardOpenCvWorker,
  diagnoseAutoLockCornerQuality,
  isAutoLockCornerQualityOk,
  isNearFullFrameCorners,
  loadScannerPrefs,
  recognizeCanvasFullBoardFromImageUrl,
  recognizeFullBoardFromImageUrlInWorker,
  recognizeStoneClusterBoardFromImageUrl,
  recognizeTsumegoFromImageUrl,
  refineStonesOnLockedCorners,
  resetOpenCvLoadState,
  setScannerEnableOpenCv,
  shouldWarnOpenCvOnThisDevice,
  PLACEMENT_TO_PARTIAL_CORNER,
  partialCornerToPlacement,
  withTimeout,
  type PartialScanCorner,
  type ScanGuideMode,
} from '../features/scanner';

/** 掃描診斷：localStorage `kataweb-scan-debug=1` 或 ?scanDebug=1 時輸出 console。 */
function isScanDebugEnabled(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('scanDebug') === '1') return true;
    return window.localStorage?.getItem('kataweb-scan-debug') === '1';
  } catch {
    return false;
  }
}

function scanDebugLog(label: string, payload: Record<string, unknown>): void {
  if (!isScanDebugEnabled()) return;
  console.info(`[scan-debug] ${label}`, payload);
}
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  PhotoBoardCalibrationView,
  type CalibrationStep,
} from './PhotoBoardCalibrationView';

/** OpenCV 單次嘗試上限（手機易卡住，保持短） */
const OPENCV_TIMEOUT_MS = 8000;
/** Canvas 完整盤擬合上限 */
const CANVAS_FULL_TIMEOUT_MS = 12000;
/** 局部幾何：有找到棋子即可採用 */
const PARTIAL_GEOMETRY_MIN_CONFIDENCE = 0.2;
/** OpenCV 自動定格最低信心 */
const OPENCV_MIN_CONFIDENCE = 0.35;

type SizeSuggestion = {
  size: BoardSize;
  /** 是否已套用到下拉／盤面映射 */
  applied: boolean;
};

export interface PhotoBoardImportOptions {
  /** Start KataGo analysis as soon as the position is loaded. */
  analyze?: boolean;
  /** 局部題圖匯入後：設 ROI，可選自動 Frame as Tsumego。 */
  localSolve?: {
    region: { xMin: number; xMax: number; yMin: number; yMax: number };
    autoFrame?: boolean;
  };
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

const makeEmptyStones = (boardSize: BoardSize): PhotoBoardStone[] =>
  Array.from({ length: boardSize * boardSize }, () => null);

export const PhotoBoardModal: React.FC<PhotoBoardModalProps> = ({
  onClose,
  onImportSgf,
  onAddSetupStones,
  // 拍照辨識固定以 19 路為預設，不沿用對局盤面大小
  defaultBoardSize: _ignoredDefaultBoardSize,
  defaultKomi,
  currentBoard,
  currentPlayer,
  initialPhotoFile = null,
  returnFocus,
}) => {
  void _ignoredDefaultBoardSize;
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const t = React.useMemo(() => (zh: string, en: string): string => (isEn ? en : zh), [isEn]);

  const galleryInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const photoUrlRef = React.useRef<string | null>(null);
  const toolRef = React.useRef<TraceTool>(currentPlayer ?? 'black');
  /** 已自動辨識過的「圖＋模式」鍵；換模式必須重跑，不可只靠 photoUrl */
  const autoRecognizedKeyRef = React.useRef<string | null>(null);
  const suppressRemapRef = React.useRef(false);
  /** 辨識世代：換圖／取消時遞增，忽略過期 async 結果 */
  const autoTraceGenerationRef = React.useRef(0);
  /** auto | manual：手動改下拉後，重辨時不自動覆寫格數。 */
  const sizeSourceRef = React.useRef<'auto' | 'manual'>('auto');
  const scanModeRef = React.useRef<'full' | 'partial'>('full');

  // 拍照辨識預設 19 路（與 kayago 相同）；不沿用目前對局的 9/13，以免格線錯位。
  const [boardSize, setBoardSize] = React.useState<BoardSize>(19);
  /** 局部題圖：掃描可見格數，匯入時貼到對應的 9／13／19 路一角。 */
  const [scanMode, setScanMode] = React.useState<'full' | 'partial'>('full');
  scanModeRef.current = scanMode;
  const [placementCorner, setPlacementCorner] = React.useState<BoardCornerPlacement>('top-left');
  /** 相機局部取景引導角（含中央） */
  const [guideCorner, setGuideCorner] = React.useState<PartialScanCorner>('TL');
  const [autoGuessCorner, setAutoGuessCorner] = React.useState(true);
  const [sizeSuggestion, setSizeSuggestion] = React.useState<SizeSuggestion | null>(null);
  const [komiText, setKomiText] = React.useState(() => String(defaultKomi));
  const komi = parseKomiInput(komiText);
  const [nextPlayer, setNextPlayer] = React.useState<Player>(() => currentPlayer ?? 'black');
  const [tool, setToolState] = React.useState<TraceTool>(currentPlayer ?? 'black');
  const [stones, setStones] = React.useState<PhotoBoardStone[]>(() => makeEmptyStones(19));
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null);
  const [photoName, setPhotoName] = React.useState('');
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [step, setStep] = React.useState<CalibrationStep>('corners');
  const [cameraAvailability, setCameraAvailability] = React.useState<CameraAvailability>('unknown');
  const [liveCameraSupported, setLiveCameraSupported] = React.useState(false);
  const [cameraCaptureOpen, setCameraCaptureOpen] = React.useState(false);
  const [isAutoTracing, setIsAutoTracing] = React.useState(false);
  const [autoTraceStatus, setAutoTraceStatus] = React.useState<string | null>(null);
  const [mokuSensitivity, setMokuSensitivity] = React.useState(MOKU_DEFAULT_SENSITIVITY);
  const [mokuDownloadPercent, setMokuDownloadPercent] = React.useState<number | null>(null);
  const [cornerFractions, setCornerFractions] = React.useState<CornerFractions | null>(null);
  const [photoNatural, setPhotoNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [hasMokuCache, setHasMokuCache] = React.useState(false);
  /** 完整盤 OpenCV 加強：預設關，持久化於 scannerPrefs */
  const [enableOpenCv, setEnableOpenCv] = React.useState(() => loadScannerPrefs().enableOpenCv);
  const enableOpenCvRef = React.useRef(enableOpenCv);
  enableOpenCvRef.current = enableOpenCv;
  const openCvDeviceWarning = shouldWarnOpenCvOnThisDevice();

  useEscapeToClose(onClose, !cameraCaptureOpen);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>(true, { returnFocus });

  const currentBoardSize = React.useMemo<BoardSize | null>(() => {
    const size = currentBoard?.length;
    return BOARD_SIZES.includes(size as BoardSize) ? (size as BoardSize) : null;
  }, [currentBoard]);

  const counts = React.useMemo(() => {
    let black = 0;
    let white = 0;
    for (const stone of stones) {
      if (stone === 'black') black += 1;
      else if (stone === 'white') white += 1;
    }
    return { black, white, total: black + white };
  }, [stones]);

  const canImportPartial = scanMode === 'partial' && counts.total > 0;
  const canImportFull = scanMode === 'full' && counts.total > 0 && komi !== null;
  const canImport = canImportPartial || canImportFull;
  // 局部題固定貼到 19 路；僅在目前也是 19 路時允許「添加到棋盤」
  const canAddToCurrent = !!onAddSetupStones
    && counts.total > 0
    && (scanMode === 'partial'
      ? currentBoardSize === PARTIAL_TARGET_FULL_SIZE
      : currentBoardSize === boardSize);
  const cameraUnavailable = cameraAvailability === 'unavailable' && !liveCameraSupported;
  const cameraButtonTitle = cameraUnavailable
    ? t('未偵測到相機', 'No camera detected')
    : t('用相機拍攝棋盤', 'Take board photo with camera');
  const clearBoardTitle = counts.total > 0
    ? t('清除所有標記的棋子', 'Clear all traced stones')
    : t('沒有可清除的標記', 'No traced stones to clear');
  const importBoardTitle = counts.total === 0
    ? t('先標記至少一顆棋子，才能匯入盤面', 'Trace at least one stone to import a board position')
    : scanMode === 'partial'
      ? t('貼到 19 路一角、框選解題並啟動本機 AI', 'Place on 19×19, frame the problem, and start local AI')
      : komi === null
        ? t('請輸入貼目，才能匯入盤面', 'Enter a komi to import a board position')
        : t('匯入為 SGF', 'Import as SGF');
  const addToCurrentTitle =
    counts.total === 0
      ? t('先標記至少一顆棋子，才能加入目前盤面', 'Trace at least one stone to add it to the current board')
      : scanMode === 'partial' && currentBoardSize !== PARTIAL_TARGET_FULL_SIZE
        ? t(
          `局部題需貼到 19 路；目前盤面是 ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}`,
          `Partial problems map to 19×19; current board is ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}`
        )
        : currentBoardSize !== boardSize && scanMode === 'full'
          ? t(
            `目前盤面是 ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}，不是 ${boardSize}x${boardSize}`,
            `Current board is ${currentBoardSize ?? '?'}x${currentBoardSize ?? '?'}, not ${boardSize}x${boardSize}`
          )
          : t('把標記的棋子加入目前盤面作為擺子', 'Add traced stones as setup stones on the current board');

  React.useEffect(() => {
    return () => {
      revokeObjectUrl(photoUrlRef.current);
      clearMokuInferenceCache();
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

  const cancelAutoTrace = React.useCallback((status?: string) => {
    autoTraceGenerationRef.current += 1;
    setIsAutoTracing(false);
    setMokuDownloadPercent(null);
    suppressRemapRef.current = false;
    cancelFullBoardOpenCvWorker();
    resetOpenCvLoadState();
    if (status) setAutoTraceStatus(status);
  }, []);

  const choosePhoto = React.useCallback((file: File | undefined) => {
    if (!file) return;
    // 中止進行中的辨識，避免舊結果蓋掉新圖或一直鎖住 UI
    cancelAutoTrace();
    revokeObjectUrl(photoUrlRef.current);
    photoUrlRef.current = null;
    clearMokuInferenceCache();
    setHasMokuCache(false);
    autoRecognizedKeyRef.current = null;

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
    // 先不要放預設大外框；成功後直進校準棋子（免拖角）。
    setCornerFractions(null);
    setPhotoNatural(null);
    setStones(makeEmptyStones(boardSize));
    setSizeSuggestion(null);
    sizeSourceRef.current = 'auto';
    setStep('stones');
    setAutoTraceStatus(t('自動辨識棋盤中…', 'Detecting board...'));
  }, [boardSize, cancelAutoTrace, t]);

  const ensureManualCorners = React.useCallback(() => {
    setCornerFractions((current) => {
      if (current && areCornersUsable(current)) return current;
      if (photoNatural) return defaultCornerFractions(photoNatural.width, photoNatural.height);
      return defaultCornerFractions(1000, 1000);
    });
  }, [photoNatural]);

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

  const setTraceTool = React.useCallback((nextTool: TraceTool) => {
    toolRef.current = nextTool;
    setToolState(nextTool);
  }, []);

  const setStoneAt = React.useCallback((index: number, value: PhotoBoardStone) => {
    setStones((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      if ((prev[index] ?? null) === value) return prev;
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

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
      setStep('stones');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraCaptureOpen, setTraceTool]);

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

  const cameraGuideMode = React.useMemo<ScanGuideMode>(() => {
    if (scanMode === 'partial') {
      return {
        kind: 'partial',
        corner: guideCorner,
        visibleSize: boardSize,
      };
    }
    const size = boardSize === 9 || boardSize === 13 || boardSize === 19 ? boardSize : 19;
    return { kind: 'full', boardSize: size };
  }, [boardSize, guideCorner, scanMode]);

  const autoTracePhoto = React.useCallback(async (overrideUrl?: string, useCurrentCorners = false) => {
    const targetUrl = overrideUrl ?? photoUrl;
    if (!targetUrl) return;
    const generation = ++autoTraceGenerationRef.current;
    const isStale = () => generation !== autoTraceGenerationRef.current;

    setIsAutoTracing(true);
    setMokuDownloadPercent(null);
    setAutoTraceStatus(t('自動辨識棋盤中…', 'Detecting board...'));
    suppressRemapRef.current = true;
    try {
      // 主路徑：完整盤 Moku 閘門→子團→ROI；局部題幾何。useCurrentCorners 時才依手動角點採樣。
      if (!useCurrentCorners) {
        try {
          if (scanModeRef.current === 'partial') {
            setAutoTraceStatus(t('尋找棋子並推算格線…', 'Finding stones and inferring grid...'));
            const cornerHint = autoGuessCorner
              ? undefined
              : PLACEMENT_TO_PARTIAL_CORNER[placementCorner];
            const padCorner = cornerHint ?? (guideCorner !== 'center' ? guideCorner : undefined);
            const vision = await withTimeout(
              recognizeTsumegoFromImageUrl(targetUrl, {
                expectedBoardSize: boardSize,
                expectedCorner: padCorner,
              }),
              15000,
              '局部題幾何辨識逾時',
            );
            if (isStale()) return;
            setHasMokuCache(false);
            const filled = vision.stones.filter(Boolean).length;
            if (filled >= 1 && (vision.confidence >= PARTIAL_GEOMETRY_MIN_CONFIDENCE || filled >= 2)) {
              if (vision.boardSize !== boardSize && sizeSourceRef.current !== 'manual') {
                setBoardSize(vision.boardSize as BoardSize);
                setSizeSuggestion({ size: vision.boardSize as BoardSize, applied: true });
              } else if (vision.boardSize !== boardSize) {
                setSizeSuggestion({ size: vision.boardSize as BoardSize, applied: false });
              }
              if (vision.detectedCorner && vision.detectedCorner !== 'center') {
                setPlacementCorner(partialCornerToPlacement(vision.detectedCorner));
                setGuideCorner(vision.detectedCorner);
              }
              setStones(vision.stones);
              if (vision.corners && areCornersUsable(vision.corners)) {
                setCornerFractions(vision.corners);
              }
              setStep('stones');
              setAutoTraceStatus(
                t(
                  `已依棋子定格（${filled} 子，信心 ${Math.round(vision.confidence * 100)}%）。請檢查後匯入。`,
                  `Grid from stones (${filled} stones, ${Math.round(vision.confidence * 100)}% confidence). Review before importing.`,
                ),
              );
              return;
            }
            if (vision.corners && areCornersUsable(vision.corners)) {
              setCornerFractions(vision.corners);
              setStones(makeEmptyStones(boardSize));
              setStep('stones');
              setAutoTraceStatus(
                t(
                  '已對準盤面區域，但尚未辨識到棋子。請手動點選交叉點標記，或重拍更清晰的題圖。',
                  'Board region found, but no stones detected. Mark intersections manually or retake a clearer photo.',
                ),
              );
              return;
            }
            setCornerFractions(null);
            setStones(makeEmptyStones(boardSize));
            setStep('stones');
            setAutoTraceStatus(
              t(
                '無法從棋子推算格線。請重拍（題圖盡量佔滿取景框）或手動標記棋子。',
                'Could not infer grid from stones. Retake with the problem filling the frame, or mark stones manually.',
              ),
            );
            return;
          }

          // —— 完整棋盤：Moku 全自動（品質閘門）→ 棋子團 → Canvas／ROI → 可選 OpenCV ——
          const requestedSize = (boardSize === 9 || boardSize === 13 || boardSize === 19 ? boardSize : 19) as 9 | 13 | 19;

          const applyInferredSize = (inferred: number) => {
            if (inferred === boardSize) return;
            if (sizeSourceRef.current !== 'manual') {
              setBoardSize(inferred as BoardSize);
              setSizeSuggestion({ size: inferred as BoardSize, applied: true });
            } else if (inferred !== boardSize) {
              setSizeSuggestion({ size: inferred as BoardSize, applied: false });
            }
          };

          const acceptAutoLock = async (
            corners: CornerFractions,
            stones: PhotoBoardStone[],
            size: number,
            keepMokuCache: boolean,
            opts?: { trustMoku?: boolean },
          ) => {
            applyInferredSize(size);
            setCornerFractions(corners);
            setStep('stones');
            const trustMoku = opts?.trustMoku !== false && keepMokuCache;
            let finalStones = stones;
            let usedMoku = keepMokuCache;
            const beforeFilled = stones.filter(Boolean).length;

            // 對齊 Kaya：Moku 成功時直接採用模型網格吸附，不用亮度覆寫。
            // 僅在棋子明顯偏少時，用扭曲／古典「只填空點」補強。
            if (trustMoku && beforeFilled >= 2) {
              const densify =
                beforeFilled < Math.max(8, Math.floor(size * size * 0.08));
              if (densify) {
                setAutoTraceStatus(t('補強漏判棋子中…', 'Filling sparse stone detections...'));
                try {
                  const refined = await refineStonesOnLockedCorners(
                    targetUrl,
                    corners,
                    size as BoardSize,
                    {
                      sensitivity: mokuSensitivity,
                      mode: 'moku-first',
                      mokuStones: stones,
                    },
                  );
                  if (isStale()) return;
                  if (refined.filled >= beforeFilled) {
                    finalStones = refined.stones;
                    usedMoku = true;
                  }
                  scanDebugLog('acceptAutoLock-densify', {
                    beforeFilled,
                    afterFilled: refined.filled,
                    source: refined.source,
                  });
                } catch (refineError) {
                  if (isStale()) return;
                  console.warn('Sparse stone fill failed', refineError);
                }
              } else {
                scanDebugLog('acceptAutoLock-trust-moku', {
                  beforeFilled,
                  afterFilled: beforeFilled,
                  skippedRefine: true,
                });
              }
            } else if (!trustMoku) {
              setAutoTraceStatus(t('依鎖定角點重判棋子中…', 'Re-classifying stones on locked corners...'));
              try {
                const refined = await refineStonesOnLockedCorners(
                  targetUrl,
                  corners,
                  size as BoardSize,
                  { sensitivity: mokuSensitivity, mode: 'warped' },
                );
                if (isStale()) return;
                if (refined.filled >= 2) {
                  finalStones = refined.stones;
                  usedMoku = keepMokuCache;
                }
                scanDebugLog('acceptAutoLock-warped', {
                  beforeFilled,
                  afterFilled: refined.filled,
                  source: refined.source,
                });
              } catch (refineError) {
                if (isStale()) return;
                console.warn('Corner stone refine failed', refineError);
              }
            }

            if (isStale()) return;
            setHasMokuCache(usedMoku);
            setStones(finalStones);
            const filled = finalStones.filter(Boolean).length;
            setAutoTraceStatus(
              t(
                `已鎖定盤面（${filled} 子）。請檢查後匯入。`,
                `Board locked (${filled} stones). Review before importing.`,
              ),
            );
          };

          // 1) Moku 全自動抓角（通過閘門才採用）
          let mokuSeedPoints: Array<{ x: number; y: number; color: 'black' | 'white'; score?: number }> = [];
          if (typeof Worker !== 'undefined') {
            try {
              setAutoTraceStatus(t('AI 自動鎖定棋盤中…', 'AI auto-locking board...'));
              const mokuResult = await withTimeout(
                recognizePhotoBoardWithMoku(targetUrl, requestedSize, {
                  sensitivity: mokuSensitivity,
                  overrideCorners: null,
                  onProgress: (event) => {
                    if (isStale()) return;
                    formatMokuProgress(event);
                  },
                }),
                90000,
                'AI 辨識逾時',
              );
              if (isStale()) return;
              setMokuDownloadPercent(null);
              mokuSeedPoints = [
                ...mokuResult.rawBlackStones.map((p) => ({
                  x: p.x,
                  y: p.y,
                  color: 'black' as const,
                  score: p.score,
                })),
                ...mokuResult.rawWhiteStones.map((p) => ({
                  x: p.x,
                  y: p.y,
                  color: 'white' as const,
                  score: p.score,
                })),
              ];
              const mokuFilled = mokuResult.stones.filter(Boolean).length;
              const quality = diagnoseAutoLockCornerQuality(mokuResult.corners);
              const nearFull = isNearFullFrameCorners(mokuResult.corners);
              const mokuCornersOk =
                mokuResult.corners
                && quality.ok
                && !nearFull
                && mokuFilled >= 2
                && mokuResult.stones.length === requestedSize * requestedSize;
              scanDebugLog('moku-auto-lock', {
                filled: mokuFilled,
                black: mokuResult.black,
                white: mokuResult.white,
                cornersDetected: mokuResult.cornersDetected,
                detectedCornerCount: mokuResult.detectedCornerCount,
                quality,
                nearFull,
                accepted: Boolean(mokuCornersOk),
                corners: mokuResult.corners,
              });
              if (mokuCornersOk && mokuResult.corners) {
                await acceptAutoLock(
                  mokuResult.corners,
                  mokuResult.stones,
                  requestedSize,
                  true,
                  { trustMoku: true },
                );
                return;
              }
              setAutoTraceStatus(
                t(
                  `AI 角點未通過品質檢查${quality.reason ? `（${quality.reason}）` : ''}，改以棋子團定盤…`,
                  `AI corners rejected${quality.reason ? ` (${quality.reason})` : ''}; locking via stone cluster...`,
                ),
              );
            } catch (mokuError) {
              if (isStale()) return;
              setMokuDownloadPercent(null);
              console.warn('Moku auto-lock failed', mokuError);
              const cached = getCachedMokuRawDetections();
              if (cached) {
                mokuSeedPoints = [
                  ...cached.rawBlackStones.map((p) => ({
                    x: p.x,
                    y: p.y,
                    color: 'black' as const,
                    score: p.score,
                  })),
                  ...cached.rawWhiteStones.map((p) => ({
                    x: p.x,
                    y: p.y,
                    color: 'white' as const,
                    score: p.score,
                  })),
                ];
              }
              setAutoTraceStatus(
                t('AI 辨識未完成，改以棋子團定盤…', 'AI unfinished; locking via stone cluster...'),
              );
            }
          }

          if (isStale()) return;

          // 2) 棋子團定盤（可併用 Moku raw 點）
          try {
            const cluster = await withTimeout(
              recognizeStoneClusterBoardFromImageUrl(targetUrl, requestedSize, {
                seedPoints: mokuSeedPoints,
              }),
              CANVAS_FULL_TIMEOUT_MS,
              '棋子團定盤逾時',
            );
            if (isStale()) return;
            const clusterFilled = cluster.stones.filter(Boolean).length;
            const clusterSize = (cluster.inferredBoardSize ?? cluster.boardSize) as 9 | 13 | 19;
            if (
              cluster.stage === 'stones'
              && cluster.corners
              && isAutoLockCornerQualityOk(cluster.corners)
              && !isNearFullFrameCorners(cluster.corners)
              && clusterFilled >= 2
              && cluster.stones.length === clusterSize * clusterSize
            ) {
              await acceptAutoLock(
                cluster.corners,
                cluster.stones,
                clusterSize,
                Boolean(mokuSeedPoints.length),
              );
              return;
            }
          } catch (clusterError) {
            if (isStale()) return;
            console.warn('Stone cluster lock failed', clusterError);
          }

          if (isStale()) return;
          setAutoTraceStatus(t('尋找棋子並推算格線…', 'Finding stones and inferring grid...'));

          // 3) Canvas／強化 ROI
          const canvas = await withTimeout(
            recognizeCanvasFullBoardFromImageUrl(targetUrl, requestedSize),
            CANVAS_FULL_TIMEOUT_MS,
            'Canvas 網格擬合逾時',
          );
          if (isStale()) return;

          const canvasFilled = canvas.stones.filter(Boolean).length;
          const canvasSize = (canvas.inferredBoardSize ?? canvas.boardSize) as 9 | 13 | 19;
          const canvasOk =
            canvas.corners
            && isAutoLockCornerQualityOk(canvas.corners)
            && !isNearFullFrameCorners(canvas.corners)
            && canvasFilled >= 2
            && canvas.confidence >= 0.35
            && canvas.stones.length === canvasSize * canvasSize;

          if (canvasOk && canvas.corners) {
            await acceptAutoLock(
              canvas.corners,
              canvas.stones,
              canvasSize,
              Boolean(getCachedMokuRawDetections()),
            );
            return;
          }

          const openCvSize = canvas.inferredBoardSize && canvas.confidence >= 0.2
            ? canvas.inferredBoardSize
            : requestedSize;

          // 4) 可選 OpenCV
          if (enableOpenCvRef.current) {
            if (openCvDeviceWarning) {
              setAutoTraceStatus(
                t(
                  'OpenCV 網格擬合中（背景執行，可按取消辨識立刻停止）…',
                  'OpenCV grid fitting in background — tap Cancel detect to stop immediately...',
                ),
              );
            } else {
              setAutoTraceStatus(
                t('OpenCV 網格擬合中（可取消）…', 'OpenCV grid fitting (cancellable)...'),
              );
            }
            await new Promise<void>((resolve) => {
              self.setTimeout(() => resolve(), 40);
            });
            if (isStale()) return;
            try {
              const vision = await recognizeFullBoardFromImageUrlInWorker(targetUrl, {
                boardSize: openCvSize,
                maxSide: 720,
                loadTimeoutMs: OPENCV_TIMEOUT_MS,
              });
              if (isStale()) return;
              if (
                vision.confidence >= OPENCV_MIN_CONFIDENCE
                && vision.stones.some(Boolean)
                && vision.corners
                && isAutoLockCornerQualityOk(vision.corners)
                && !isNearFullFrameCorners(vision.corners)
              ) {
                await acceptAutoLock(
                  vision.corners,
                  vision.stones,
                  openCvSize,
                  Boolean(getCachedMokuRawDetections()),
                );
                return;
              }
            } catch (cvError) {
              if (isStale()) return;
              console.warn('OpenCV full-board vision failed', cvError);
              cancelFullBoardOpenCvWorker();
            }
          }

          // 全部失敗：禁止整圖假大框；留在校準棋子並提示重拍／進階對齊
          setHasMokuCache(false);
          setCornerFractions(null);
          setStones(makeEmptyStones(requestedSize));
          setStep('stones');
          setAutoTraceStatus(
            t(
              enableOpenCvRef.current
                ? '無法自動鎖定盤面。請重拍，或開啟「對齊角點（進階）」後再辨識。'
                : '無法自動鎖定。請重拍、開啟「OpenCV 加強」，或用「對齊角點（進階）」後重試。',
              enableOpenCvRef.current
                ? 'Could not auto-lock. Retake, or open Align corners (advanced) then re-detect.'
                : 'Could not auto-lock. Retake, enable OpenCV boost, or use Align corners (advanced).',
            ),
          );
          return;
        } catch (visionError) {
          if (isStale()) return;
          console.warn('Dual-channel board vision failed', visionError);
          if (scanModeRef.current === 'partial') {
            setHasMokuCache(false);
            setCornerFractions(null);
            setStones(makeEmptyStones(boardSize));
            setStep('stones');
            setAutoTraceStatus(
              t(
                '局部題幾何辨識失敗。請重拍（題圖佔滿取景框）或手動標記棋子。',
                'Partial geometry failed. Retake with the problem filling the frame, or mark stones manually.',
              ),
            );
            return;
          }
          setHasMokuCache(false);
          setCornerFractions(null);
          setStones(makeEmptyStones(boardSize));
          setStep('stones');
          setAutoTraceStatus(
            t(
              '自動鎖定失敗。請重拍，或開啟「對齊角點（進階）」後再「重新自動辨識」。',
              'Auto-lock failed. Retake, or open Align corners (advanced) then Re-detect.',
            ),
          );
          return;
        }
      }

      if (isStale()) return;
      // 局部題已在上方完整處理
      if (scanModeRef.current === 'partial') return;

      // 僅在使用者已手動對齊角點後，才用角點重採樣棋子（可選 Moku，但強制 overrideCorners）
      const lockedCorners =
        useCurrentCorners && cornerFractions && areCornersUsable(cornerFractions)
          ? cornerFractions
          : null;
      if (!lockedCorners) {
        ensureManualCorners();
        setStep('corners');
        setAutoTraceStatus(
          t(
            '請先拖曳四角對準棋盤，再按「重新自動辨識」。',
            'Drag the four corners onto the board, then tap Re-detect.',
          ),
        );
        return;
      }

      if (typeof Worker !== 'undefined') {
        try {
          setAutoTraceStatus(t('依已對齊角點辨識棋子中…', 'Detecting stones with locked corners...'));
          const mokuResult = await withTimeout(
            recognizePhotoBoardWithMoku(targetUrl, boardSize, {
              sensitivity: mokuSensitivity,
              overrideCorners: lockedCorners,
              onProgress: (event) => {
                if (isStale()) return;
                formatMokuProgress(event);
              },
            }),
            90000,
            'AI 辨識逾時',
          );
          if (isStale()) return;
          setMokuDownloadPercent(null);
          // 角點維持使用者鎖定；棋子信任 Moku，再用扭曲 k-means 只填空點
          setHasMokuCache(true);
          setCornerFractions(lockedCorners);
          let finalStones = mokuResult.stones;
          try {
            const refined = await refineStonesOnLockedCorners(
              targetUrl,
              lockedCorners,
              boardSize,
              {
                sensitivity: mokuSensitivity,
                mode: 'warped',
                mokuStones: mokuResult.stones,
              },
            );
            if (isStale()) return;
            if (refined.filled >= 2) finalStones = refined.stones;
            scanDebugLog('locked-corners-refine', {
              mokuFilled: mokuResult.total,
              refinedFilled: refined.filled,
              source: refined.source,
            });
          } catch (refineError) {
            console.warn('Warped refine on locked corners failed', refineError);
          }
          setStones(finalStones);
          setStep('stones');
          const filled = finalStones.filter(Boolean).length;
          setAutoTraceStatus(
            filled > 0
              ? t('已依對齊角點辨識棋子，請檢查後再匯入。', 'Stones detected with locked corners. Review before importing.')
              : t('角點已鎖定，但未辨識到棋子。可調高靈敏度或手動標記。', 'Corners locked, but no stones found. Raise sensitivity or mark manually.'),
          );
          return;
        } catch (mokuError) {
          if (isStale()) return;
          const message = mokuError instanceof Error ? mokuError.message : String(mokuError);
          console.warn('Moku stone sampling with locked corners failed', mokuError);
          setMokuDownloadPercent(null);
          setHasMokuCache(false);
          setAutoTraceStatus(
            t(
              `角點採樣失敗（${message}），改用扭曲校正重判…`,
              `Corner sampling failed (${message}), using warped reclassify…`,
            ),
          );
        }
      }

      if (isStale()) return;

      try {
        const refined = await refineStonesOnLockedCorners(targetUrl, lockedCorners, boardSize, {
          sensitivity: mokuSensitivity,
          mode: 'warped',
        });
        if (isStale()) return;
        setCornerFractions(lockedCorners);
        setStones(refined.stones);
        setStep(refined.filled > 0 ? 'stones' : 'corners');
        setAutoTraceStatus(
          refined.filled > 0
            ? t(
              `已依對齊角點辨識 ${refined.filled} 顆棋子。`,
              `Detected ${refined.filled} stones with locked corners.`,
            )
            : t(
              '未辨識到棋子。請調整角點或手動標記。',
              'No stones found. Adjust corners or mark manually.',
            ),
        );
        return;
      } catch (warpError) {
        console.warn('Warped locked-corner classify failed', warpError);
      }

      const classicSensitivity = Math.round(((mokuSensitivity - 0.5) / 0.5) * 100);
      const result = await recognizePhotoBoardFromImageUrl(targetUrl, boardSize, {
        ...getPhotoBoardRecognitionOptionsForSensitivity(
          Number.isFinite(classicSensitivity) ? classicSensitivity : DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY
        ),
        ...(photoNatural
          ? { corners: cornersToImagePixels(lockedCorners, photoNatural.width, photoNatural.height) }
          : {}),
      });
      if (isStale()) return;
      setCornerFractions(lockedCorners);
      setStones(result.stones);
      setStep(result.total > 0 ? 'stones' : 'corners');
      setAutoTraceStatus(
        result.total > 0
          ? t(
            `已依對齊角點辨識 ${result.total} 顆棋子。`,
            `Detected ${result.total} stones with locked corners.`,
          )
          : t(
            '未辨識到棋子。請調整角點或手動標記。',
            'No stones found. Adjust corners or mark manually.',
          ),
      );
    } catch (error) {
      if (isStale()) return;
      console.warn('Photo board auto trace failed', error);
      setCornerFractions(null);
      setStep('stones');
      setAutoTraceStatus(
        t(
          '無法自動辨識這張照片。請重拍，或開啟「對齊角點（進階）」後再辨識。',
          'Could not auto-detect this photo. Retake, or open Align corners (advanced) then re-detect.',
        ),
      );
    } finally {
      if (!isStale()) {
        setMokuDownloadPercent(null);
        setIsAutoTracing(false);
        suppressRemapRef.current = false;
      }
    }
  }, [
    autoGuessCorner,
    boardSize,
    cornerFractions,
    ensureManualCorners,
    formatMokuProgress,
    guideCorner,
    mokuSensitivity,
    photoNatural,
    photoUrl,
    placementCorner,
    t,
  ]);

  React.useEffect(() => {
    if (!photoUrl) {
      autoRecognizedKeyRef.current = null;
      return;
    }
    const key = `${photoUrl}|${scanMode}`;
    if (autoRecognizedKeyRef.current === key) return;
    autoRecognizedKeyRef.current = key;
    // 首次選圖或切換完整／局部模式時自動辨識
    void autoTracePhoto(photoUrl, false);
  }, [autoTracePhoto, photoUrl, scanMode]);

  // 拖曳角點：僅 remap 原始偵測點（對齊 Kaya buildMokuResult）。
  // 改靈敏度／路數：需 refilter decode（門檻變了）。局部題不走全盤透視。
  const lastMokuRemapKeyRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (scanMode === 'partial') return;
    if (suppressRemapRef.current || !hasMokuCache || !cornerFractions || !areCornersUsable(cornerFractions)) {
      return;
    }
    const thresholdKey = `${boardSize}|${mokuSensitivity}`;
    const prev = lastMokuRemapKeyRef.current;
    const thresholdChanged = prev !== null && !prev.startsWith(thresholdKey);
    lastMokuRemapKeyRef.current = `${thresholdKey}|corners`;

    if (thresholdChanged || prev === null) {
      const remapped = refilterCachedMokuRecognition(boardSize, {
        sensitivity: mokuSensitivity,
        overrideCorners: cornerFractions,
      });
      if (remapped) setStones(remapped.stones);
      return;
    }

    const remapped = remapCachedMokuStones(cornerFractions, boardSize, mokuSensitivity);
    if (remapped) setStones(remapped.stones);
  }, [boardSize, cornerFractions, hasMokuCache, mokuSensitivity, scanMode]);

  const updateBoardSize = (next: BoardSize, source: 'auto' | 'manual' = 'manual') => {
    sizeSourceRef.current = source;
    if (source === 'manual') {
      setSizeSuggestion((prev) => {
        if (!prev) return null;
        if (prev.size === next) return { size: next, applied: true };
        return { ...prev, applied: false };
      });
    }
    if (next === boardSize) return;
    setBoardSize(next);
    if (hasMokuCache && cornerFractions && areCornersUsable(cornerFractions)) {
      const remapped = refilterCachedMokuRecognition(next, {
        sensitivity: mokuSensitivity,
        overrideCorners: cornerFractions,
      });
      if (remapped) {
        setStones(remapped.stones);
        return;
      }
    }
    setStones((prev) => resizePhotoBoardStones(prev, boardSize, next));
  };

  const applySizeSuggestion = () => {
    if (!sizeSuggestion) return;
    updateBoardSize(sizeSuggestion.size, 'auto');
    setSizeSuggestion({ size: sizeSuggestion.size, applied: true });
    setAutoTraceStatus(
      t(
        `已套用題圖格數 ${sizeSuggestion.size}×${sizeSuggestion.size}。`,
        `Applied problem grid ${sizeSuggestion.size}×${sizeSuggestion.size}.`,
      ),
    );
  };

  const reEstimateCorners = () => {
    setCornerFractions(null);
    setSizeSuggestion(null);
    sizeSourceRef.current = 'auto';
    setStep('stones');
    void autoTracePhoto(undefined, false);
  };

  const clearBoard = () => setStones(makeEmptyStones(boardSize));

  const importBoard = (analyze: boolean) => {
    if (!canImport) return;

    if (scanMode === 'partial') {
      const targetSize = PARTIAL_TARGET_FULL_SIZE;
      const corner = autoGuessCorner ? guessCornerFromPartialStones(stones, boardSize) : placementCorner;
      const placed = mapPartialStonesToFullBoard(stones, boardSize, targetSize, corner);
      if (placed.length === 0) return;
      const fullStones = expandPlacedStonesToGrid(placed, targetSize);
      const region = regionFromPlacedStones(placed, targetSize, 1);
      const sgf = buildPhotoBoardSetupSgf({
        boardSize: targetSize,
        stones: fullStones,
        // 局部死活匯入預設貼目 0；引擎另以 overrideKomi 鎖定
        komi: 0,
        nextPlayer,
        sourceName: photoName || undefined,
      });
      void onImportSgf(sgf, {
        analyze,
        localSolve: region
          ? { region, autoFrame: true }
          : undefined,
      });
      return;
    }

    if (komi === null) return;
    const sgf = buildPhotoBoardSetupSgf({
      boardSize,
      stones,
      komi,
      nextPlayer,
      sourceName: photoName || undefined,
    });
    void onImportSgf(sgf, { analyze });
  };

  const addToCurrent = () => {
    if (!onAddSetupStones || !canAddToCurrent) return;
    if (scanMode === 'partial') {
      const targetSize = PARTIAL_TARGET_FULL_SIZE;
      const corner = autoGuessCorner ? guessCornerFromPartialStones(stones, boardSize) : placementCorner;
      const placed = mapPartialStonesToFullBoard(stones, boardSize, targetSize, corner);
      if (placed.length === 0) return;
      void onAddSetupStones(placed, targetSize);
      return;
    }
    const setup = stones.flatMap((stone, index) => {
      if (!stone) return [];
      return [{ x: index % boardSize, y: Math.floor(index / boardSize), player: stone as Player }];
    });
    void onAddSetupStones(setup, boardSize);
  };

  const stepButtonClass = (active: boolean) =>
    [
      'flex min-h-11 flex-1 items-center justify-center gap-2 px-3 text-sm font-medium transition-colors',
      active
        ? 'border-b-2 border-[var(--ui-accent)] text-[var(--ui-accent)]'
        : 'border-b-2 border-transparent text-[var(--ui-text-muted)]',
    ].join(' ');

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-board-title"
      className="fixed inset-0 z-50 flex h-[100dvh] max-h-[100dvh] flex-col bg-[var(--ui-surface)] text-[var(--ui-text)]"
      data-photo-board-modal="true"
      tabIndex={-1}
    >
      <header className="flex items-center justify-between gap-3 border-b border-[var(--ui-border)] px-4 py-3">
        <div>
          <h2 id="photo-board-title" className="text-base font-semibold">
            {t('棋盤圖片辨識', 'Board Image Recognition')}
          </h2>
          <p className="text-xs text-[var(--ui-text-muted)]" data-photo-board-source-name="true">
            {photoName || t('尚未選擇棋盤照片', 'No board photo selected')}
          </p>
        </div>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full border border-[var(--ui-border)]"
          onClick={onClose}
          aria-label={t('關閉', 'Close')}
        >
          <FaTimes />
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--ui-border)] px-4 py-2">
        <div className="flex items-center gap-1" role="group" aria-label={t('辨識模式', 'Scan mode')} data-photo-board-scan-mode="true">
          <button
            type="button"
            className={`min-h-10 rounded-md px-3 text-sm ${scanMode === 'full' ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]' : 'border border-[var(--ui-border)]'}`}
            aria-pressed={scanMode === 'full'}
            onClick={() => {
              if (scanMode === 'full') return;
              cancelAutoTrace();
              setHasMokuCache(false);
              clearMokuInferenceCache();
              setSizeSuggestion(null);
              autoRecognizedKeyRef.current = null;
              setScanMode('full');
              if (!BOARD_SIZES.includes(boardSize) || boardSize < 9) updateBoardSize(19, 'manual');
              // scanMode effect 會依新 key 重跑辨識
            }}
          >
            {t('完整棋盤', 'Full board')}
          </button>
          <button
            type="button"
            className={`min-h-10 rounded-md px-3 text-sm ${scanMode === 'partial' ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]' : 'border border-[var(--ui-border)]'}`}
            aria-pressed={scanMode === 'partial'}
            data-photo-board-partial-mode="true"
            onClick={() => {
              if (scanMode === 'partial') return;
              cancelAutoTrace();
              setHasMokuCache(false);
              clearMokuInferenceCache();
              setSizeSuggestion(null);
              autoRecognizedKeyRef.current = null;
              sizeSourceRef.current = 'auto';
              setScanMode('partial');
              if (!PARTIAL_SCAN_SIZES.includes(boardSize)) updateBoardSize(9, 'auto');
              // 不沿用全盤 Moku 快取估格；改由局部幾何重跑
            }}
          >
            {t('局部題圖', 'Partial problem')}
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-[var(--ui-text-muted)]">
            {scanMode === 'partial' ? t('題圖格數', 'Problem grid') : t('棋盤大小', 'Board size')}
          </span>
          <select
            className="ui-input min-h-10 rounded-md px-2"
            value={boardSize}
            onChange={(event) => updateBoardSize(Number(event.target.value) as BoardSize, 'manual')}
            data-photo-board-size="true"
          >
            {(scanMode === 'partial' ? PARTIAL_SCAN_SIZES : BOARD_SIZES).map((size) => (
              <option key={size} value={size}>{`${size}x${size}`}</option>
            ))}
          </select>
        </label>
        {scanMode === 'full' ? (
          <label
            className="flex min-h-10 items-center gap-2 text-sm"
            title={
              openCvDeviceWarning
                ? t('此裝置上 OpenCV 可能較慢或卡住，可隨時按取消辨識', 'OpenCV may be slow or hang on this device; cancel anytime')
                : t('斜拍加強；預設關閉以保持穩定', 'Boost for tilted photos; off by default for stability')
            }
            data-photo-board-opencv-toggle="true"
          >
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={enableOpenCv}
              disabled={isAutoTracing}
              onChange={(event) => {
                const next = event.target.checked;
                setEnableOpenCv(next);
                setScannerEnableOpenCv(next);
              }}
            />
            <span>
              {t('OpenCV 加強', 'OpenCV boost')}
              <span className="text-[var(--ui-text-muted)]">
                {openCvDeviceWarning
                  ? t('（背景執行／可強制取消）', ' (background / force-cancel)')
                  : t('（背景執行）', ' (background)')}
              </span>
            </span>
          </label>
        ) : null}
        {sizeSuggestion && !sizeSuggestion.applied ? (
          <div
            className="flex items-center gap-2 text-sm"
            data-photo-board-size-suggestion="true"
          >
            <span className="text-[var(--ui-text-muted)]">
              {t(`推測為 ${sizeSuggestion.size}×${sizeSuggestion.size}`, `Estimated ${sizeSuggestion.size}×${sizeSuggestion.size}`)}
            </span>
            <button
              type="button"
              className="min-h-10 rounded-md border border-[var(--ui-accent)] px-3 text-sm text-[var(--ui-accent)]"
              onClick={applySizeSuggestion}
              data-photo-board-apply-size="true"
            >
              {t('套用', 'Apply')}
            </button>
          </div>
        ) : null}
        {scanMode === 'partial' ? (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={autoGuessCorner}
                onChange={(event) => setAutoGuessCorner(event.target.checked)}
                data-photo-board-auto-corner="true"
              />
              <span>{t('自動判斷角落', 'Auto-detect corner')}</span>
            </label>
            {!autoGuessCorner ? (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-[var(--ui-text-muted)]">
                  {t('貼到 19 路', 'Place on 19×19')}
                </span>
                <select
                  className="ui-input min-h-10 rounded-md px-2"
                  value={placementCorner}
                  onChange={(event) => {
                    const next = event.target.value as BoardCornerPlacement;
                    setPlacementCorner(next);
                    setGuideCorner(PLACEMENT_TO_PARTIAL_CORNER[next]);
                  }}
                  data-photo-board-placement-corner="true"
                >
                  {BOARD_CORNER_PLACEMENTS.map((corner) => (
                    <option key={corner} value={corner}>
                      {corner === 'top-left'
                        ? t('左上', 'Top-left')
                        : corner === 'top-right'
                          ? t('右上', 'Top-right')
                          : corner === 'bottom-left'
                            ? t('左下', 'Bottom-left')
                            : t('右下', 'Bottom-right')}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <span className="text-[var(--ui-text-muted)]">{t('取景引導', 'Camera guide')}</span>
              <select
                className="ui-input min-h-10 rounded-md px-2"
                value={guideCorner}
                onChange={(event) => {
                  const next = event.target.value as PartialScanCorner;
                  setGuideCorner(next);
                  if (next !== 'center') setPlacementCorner(partialCornerToPlacement(next));
                }}
                data-photo-board-guide-corner="true"
              >
                <option value="TL">{t('左上', 'Top-left')}</option>
                <option value="TR">{t('右上', 'Top-right')}</option>
                <option value="BL">{t('左下', 'Bottom-left')}</option>
                <option value="BR">{t('右下', 'Bottom-right')}</option>
                <option value="center">{t('中央', 'Center')}</option>
              </select>
            </label>
          </>
        ) : null}
        {scanMode === 'full' ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-[var(--ui-text-muted)]">{t('貼目', 'Komi')}</span>
            <input
              className="ui-input min-h-10 w-20 rounded-md px-2"
              value={komiText}
              onChange={(event) => setKomiText(event.target.value)}
              inputMode="decimal"
            />
          </label>
        ) : (
          <p className="text-xs text-[var(--ui-text-muted)]" data-photo-board-partial-komi="true">
            {t(
              '局部題匯入 19 路、貼目 0',
              'Partial import → 19×19, komi 0',
            )}
          </p>
        )}
        <div className="flex items-center gap-1" role="group" aria-label={t('下一手顏色', 'Next player color')}>
          <button
            type="button"
            className={`min-h-10 rounded-md px-3 text-sm ${nextPlayer === 'black' ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]' : 'border border-[var(--ui-border)]'}`}
            aria-pressed={nextPlayer === 'black'}
            onClick={() => setNextPlayer('black')}
          >
            {t('黑下一手', 'Black to play')}
          </button>
          <button
            type="button"
            className={`min-h-10 rounded-md px-3 text-sm ${nextPlayer === 'white' ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]' : 'border border-[var(--ui-border)]'}`}
            aria-pressed={nextPlayer === 'white'}
            onClick={() => setNextPlayer('white')}
          >
            {t('白下一手', 'White to play')}
          </button>
        </div>
      </div>

      {photoUrl ? (
        <div className="grid border-b border-[var(--ui-border)] bg-[var(--ui-bar)]" data-photo-board-mobile-tabs="true">
          <div className="grid grid-cols-2">
            <button
              type="button"
              className={stepButtonClass(step === 'stones')}
              onClick={() => setStep('stones')}
              data-photo-board-mobile-tab="trace"
              data-photo-board-step-tab="stones"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">1</span>
              <span>{t('校準棋子', 'Calibrate stones')}</span>
              <span className="rounded-full bg-[var(--ui-surface)] px-1.5 py-0.5 text-[0.625rem] text-[var(--ui-text-muted)]">{counts.total}</span>
            </button>
            <button
              type="button"
              className={stepButtonClass(step === 'corners')}
              onClick={() => {
                if (!cornerFractions || !areCornersUsable(cornerFractions)) {
                  ensureManualCorners();
                }
                setStep('corners');
              }}
              data-photo-board-mobile-tab="photo"
              data-photo-board-step-tab="corners"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">2</span>
              <span>{t('對齊角點（進階）', 'Align corners (advanced)')}</span>
            </button>
          </div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto px-4 py-3" data-photo-board-panel={step === 'corners' ? 'photo' : 'trace'}>
        {!photoUrl ? (
          <div
            className="grid min-h-[7rem] place-items-center rounded-xl border border-dashed border-[var(--ui-border)] bg-[var(--ui-bar)] px-4 py-8 text-center"
            data-photo-board-empty-source="true"
            data-photo-board-empty="true"
          >
            <div className="space-y-3">
              <p className="text-sm text-[var(--ui-text-muted)]">{t('尚未選擇棋盤照片', 'No board photo selected')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--ui-border)] px-4 text-sm"
                  onClick={openCameraSource}
                  disabled={cameraUnavailable}
                  title={cameraButtonTitle}
                  data-photo-board-live-camera={liveCameraSupported}
                  data-photo-board-camera-state={cameraAvailability}
                  data-photo-board-camera-unavailable={cameraUnavailable ? 'true' : undefined}
                >
                  <FaCamera />
                  {t('相機', 'Camera')}
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 text-sm text-[var(--ui-accent-contrast)]"
                  onClick={() => galleryInputRef.current?.click()}
                  aria-label={t('選擇棋盤照片檔案', 'Choose board photo file')}
                >
                  <FaFolderOpen />
                  {t('相簿', 'Photos')}
                </button>
              </div>
              {cameraUnavailable ? (
                <p className="text-xs text-[var(--ui-text-muted)]">{t('未偵測到相機。', 'No camera detected.')}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <div className="flex flex-wrap gap-2" data-photo-board-panel="photo">
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                onClick={openCameraSource}
                disabled={cameraUnavailable}
                title={cameraButtonTitle}
              >
                <FaCamera />
                {t('重拍', 'Retake')}
              </button>
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                onClick={() => galleryInputRef.current?.click()}
              >
                <FaFolderOpen />
                {t('換圖', 'Change photo')}
              </button>
              {isAutoTracing ? (
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-danger)] px-3 text-sm text-[var(--ui-danger)]"
                  onClick={() => {
                    cancelAutoTrace(
                      t(
                        '已取消自動辨識。可重試，或開啟「對齊角點（進階）」後再辨識。',
                        'Cancelled. Retry, or open Align corners (advanced) then re-detect.',
                      ),
                    );
                    setStep('stones');
                  }}
                  data-photo-board-cancel-trace="true"
                >
                  {t('取消辨識', 'Cancel detect')}
                </button>
              ) : (
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                  onClick={() => {
                    // 進階手動角點存在時沿用；否則整段重跑自動鎖定（勿誤用整圖假大框）
                    const reuseCorners =
                      step === 'corners'
                      && cornerFractions !== null
                      && areCornersUsable(cornerFractions);
                    void autoTracePhoto(undefined, reuseCorners);
                  }}
                  data-photo-board-auto-trace="true"
                >
                  {t('重新自動辨識', 'Re-detect')}
                </button>
              )}
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                onClick={() => {
                  if (isAutoTracing) {
                    cancelAutoTrace();
                  }
                  reEstimateCorners();
                }}
                data-photo-board-reestimate-corners="true"
                title={t('清除角點並重新偵測棋盤四角與題圖格數', 'Clear corners and re-detect board bounds and grid size')}
              >
                {t('重新估角', 'Re-estimate corners')}
              </button>
            </div>

            <PhotoBoardCalibrationView
              photoUrl={photoUrl}
              boardSize={boardSize}
              step={step}
              stones={stones}
              corners={cornerFractions}
              tool={tool}
              t={t}
              isDetecting={isAutoTracing}
              detectingLabel={autoTraceStatus}
              onPhotoNaturalSize={(size) => {
                setPhotoNatural(size);
              }}
              onCornersChange={setCornerFractions}
              onStonePaint={setStoneAt}
              getPaintValue={(current) => getPhotoBoardTracePaintValue(current, toolRef.current)}
            />

            {step === 'stones' ? (
              <div className="space-y-3 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-bar)] p-3" data-photo-board-auto-row="true">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                      {counts.black}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-orange-300" />
                      {counts.white}
                    </span>
                    <span className="text-[var(--ui-text-muted)]">{t('合計', 'Total')} {counts.total}</span>
                  </div>
                  <div className="flex items-center gap-1" role="group" aria-label={t('校正工具', 'Calibration tools')}>
                    <button
                      type="button"
                      className={`min-h-10 rounded-md px-3 text-sm ${tool === 'black' ? 'bg-zinc-900 text-white' : 'border border-[var(--ui-border)]'}`}
                      aria-pressed={tool === 'black'}
                      title={t('標記黑子（1 或 B）', 'Mark black (1 or B)')}
                      aria-keyshortcuts="1 B"
                      onClick={() => setTraceTool('black')}
                    >
                      ●
                    </button>
                    <button
                      type="button"
                      className={`min-h-10 rounded-md px-3 text-sm ${tool === 'white' ? 'bg-[var(--ui-surface)] text-[var(--ui-text)] ring-1 ring-[var(--ui-border)]' : 'border border-[var(--ui-border)]'}`}
                      aria-pressed={tool === 'white'}
                      title={t('標記白子（2 或 W）', 'Mark white (2 or W)')}
                      aria-keyshortcuts="2 W"
                      onClick={() => setTraceTool('white')}
                    >
                      ○
                    </button>
                    <button
                      type="button"
                      className={`inline-flex min-h-10 items-center gap-1 rounded-md px-3 text-sm ${tool === 'erase' ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]' : 'border border-[var(--ui-border)]'}`}
                      aria-pressed={tool === 'erase'}
                      title={t('清除標記（3 或 E）', 'Erase mark (3 or E)')}
                      aria-keyshortcuts="3 E"
                      onClick={() => setTraceTool('erase')}
                    >
                      <FaEraser />
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-10 items-center gap-1 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                      onClick={clearBoard}
                      disabled={counts.total === 0}
                      title={clearBoardTitle}
                      data-photo-board-clear="true"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </div>

                <label className="block space-y-1" data-photo-board-auto-trace-sensitivity="true">
                  <div className="flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
                    <span>{t('自動辨識靈敏度', 'Detection sensitivity')}</span>
                    <span data-photo-board-auto-trace-sensitivity-value="true">
                      {mokuSensitivity.toFixed(3)}
                      <span className="ml-2 opacity-70">
                        ({t('門檻', 'threshold')} {stoneThresholdFromSensitivity(mokuSensitivity).toFixed(3)})
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.001}
                    value={mokuSensitivity}
                    onChange={(event) => setMokuSensitivity(Number(event.target.value))}
                    className="w-full"
                  />
                </label>
              </div>
            ) : (
              <p className="text-center text-sm text-[var(--ui-text-muted)]">
                {t(
                  '進階：拖曳四角對準後按「重新自動辨識」，再回到「校準棋子」檢查。',
                  'Advanced: align corners, tap Re-detect, then return to Calibrate stones.',
                )}
              </p>
            )}

            {autoTraceStatus ? (
              <p className="text-center text-xs text-[var(--ui-text-muted)]" role="status">
                {autoTraceStatus}
              </p>
            ) : null}
            {mokuDownloadPercent !== null ? (
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ui-border)]">
                <div className="h-full bg-[var(--ui-accent)]" style={{ width: `${mokuDownloadPercent}%` }} />
              </div>
            ) : null}
            <p className="text-center text-[0.6875rem] text-[var(--ui-text-muted)]">
              {t('技術支援 Moku', 'Powered by Moku')}
            </p>
          </div>
        )}

        {photoError ? (
          <p id="photo-board-photo-error" className="mt-3 text-sm text-[var(--ui-danger)]" role="alert" aria-live="assertive" data-photo-board-photo-error="true">
            {photoError}
          </p>
        ) : null}
      </div>

      <footer
        className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--ui-border)] px-4 py-3"
        data-photo-board-footer="true"
        data-photo-board-empty={counts.total === 0 ? 'true' : 'false'}
      >
        <button
          type="button"
          className="min-h-11 rounded-md border border-[var(--ui-border)] px-4 text-sm"
          onClick={onClose}
        >
          {t('取消', 'Cancel')}
        </button>
        {onAddSetupStones ? (
          <button
            type="button"
            className="min-h-11 rounded-md border border-[var(--ui-border)] px-4 text-sm disabled:opacity-50"
            disabled={!canAddToCurrent}
            onClick={addToCurrent}
            title={addToCurrentTitle}
          >
            {t('添加到棋盤', 'Add to board')}
          </button>
        ) : null}
        <button
          type="button"
          className="min-h-11 rounded-md border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 text-sm text-[var(--ui-accent-contrast)] disabled:opacity-50"
          disabled={!canImport}
          onClick={() => importBoard(true)}
          title={importBoardTitle}
          data-photo-board-import="true"
          data-photo-board-import-mode="analyze"
        >
          {scanMode === 'partial'
            ? t('匯入 19 路並解題', 'Import to 19×19 & solve')
            : t('匯入為 SGF', 'Import as SGF')}
        </button>
      </footer>

      <input
        ref={galleryInputRef}
        type="file"
        accept={PHOTO_BOARD_IMAGE_ACCEPT}
        className="hidden"
        onChange={handlePhotoInputChange}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept={PHOTO_BOARD_IMAGE_ACCEPT}
        capture="environment"
        className="hidden"
        onChange={handlePhotoInputChange}
      />

      {cameraCaptureOpen ? (
        <CameraCaptureModal
          onClose={() => setCameraCaptureOpen(false)}
          onCapture={handleCameraCapture}
          guideMode={cameraGuideMode}
          locale={isEn ? 'en' : 'zh'}
        />
      ) : null}
    </div>
  );
};
