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
  recognizePhotoBoardWithMoku,
  refilterCachedMokuRecognition,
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
  defaultCornerFractions,
  type CornerFractions,
} from '../utils/photoBoardCorners';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  PhotoBoardCalibrationView,
  type CalibrationStep,
} from './PhotoBoardCalibrationView';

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

const makeEmptyStones = (boardSize: BoardSize): PhotoBoardStone[] =>
  Array.from({ length: boardSize * boardSize }, () => null);

export const PhotoBoardModal: React.FC<PhotoBoardModalProps> = ({
  onClose,
  onImportSgf,
  onAddSetupStones,
  defaultBoardSize,
  defaultKomi,
  currentBoard,
  currentPlayer,
  initialPhotoFile = null,
  returnFocus,
}) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const t = React.useMemo(() => (zh: string, en: string): string => (isEn ? en : zh), [isEn]);

  const galleryInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const photoUrlRef = React.useRef<string | null>(null);
  const toolRef = React.useRef<TraceTool>(currentPlayer ?? 'black');
  const autoRecognizedUrlRef = React.useRef<string | null>(null);
  const suppressRemapRef = React.useRef(false);

  const [boardSize, setBoardSize] = React.useState<BoardSize>(defaultBoardSize);
  const [komiText, setKomiText] = React.useState(() => String(defaultKomi));
  const komi = parseKomiInput(komiText);
  const [nextPlayer, setNextPlayer] = React.useState<Player>(() => currentPlayer ?? 'black');
  const [tool, setToolState] = React.useState<TraceTool>(currentPlayer ?? 'black');
  const [stones, setStones] = React.useState<PhotoBoardStone[]>(() => makeEmptyStones(defaultBoardSize));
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
  const [hasMokuCache, setHasMokuCache] = React.useState(false);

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

  const canAddToCurrent = !!onAddSetupStones && counts.total > 0 && currentBoardSize === boardSize;
  const cameraUnavailable = cameraAvailability === 'unavailable' && !liveCameraSupported;
  const cameraButtonTitle = cameraUnavailable
    ? t('未偵測到相機', 'No camera detected')
    : t('用相機拍攝棋盤', 'Take board photo with camera');
  const clearBoardTitle = counts.total > 0
    ? t('清除所有標記的棋子', 'Clear all traced stones')
    : t('沒有可清除的標記', 'No traced stones to clear');
  const importBoardTitle = counts.total === 0
    ? t('先標記至少一顆棋子，才能匯入盤面', 'Trace at least one stone to import a board position')
    : komi === null
      ? t('請輸入貼目，才能匯入盤面', 'Enter a komi to import a board position')
      : t('匯入為 SGF', 'Import as SGF');
  const addToCurrentTitle =
    counts.total === 0
      ? t('先標記至少一顆棋子，才能加入目前盤面', 'Trace at least one stone to add it to the current board')
      : currentBoardSize !== boardSize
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

  const choosePhoto = React.useCallback((file: File | undefined) => {
    if (!file) return;
    revokeObjectUrl(photoUrlRef.current);
    photoUrlRef.current = null;
    clearMokuInferenceCache();
    setHasMokuCache(false);
    autoRecognizedUrlRef.current = null;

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
    setCornerFractions(null);
    setStones(makeEmptyStones(boardSize));
    setStep('corners');
    setAutoTraceStatus(null);
  }, [boardSize, t]);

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

  const autoTracePhoto = React.useCallback(async (overrideUrl?: string) => {
    const targetUrl = overrideUrl ?? photoUrl;
    if (!targetUrl) return;
    setIsAutoTracing(true);
    setMokuDownloadPercent(null);
    setAutoTraceStatus(t('AI 自動辨識棋盤與棋子中…', 'Auto-detecting board and stones...'));
    suppressRemapRef.current = true;
    try {
      if (typeof Worker !== 'undefined') {
        try {
          const mokuResult = await recognizePhotoBoardWithMoku(targetUrl, boardSize, {
            sensitivity: mokuSensitivity,
            onProgress: formatMokuProgress,
          });
          setMokuDownloadPercent(null);
          setHasMokuCache(true);
          if (mokuResult.corners) {
            setCornerFractions(mokuResult.corners);
            setStones(mokuResult.stones);
            setStep(mokuResult.total > 0 ? 'stones' : 'corners');
            setAutoTraceStatus(
              mokuResult.total > 0
                ? t(
                  `AI 已辨識 ${mokuResult.total} 顆棋子，請檢查後再匯入。`,
                  `AI detected ${mokuResult.total} stones. Review before importing.`
                )
                : t(
                  '已偵測到棋盤，但未辨識到棋子。可調高靈敏度或手動標記。',
                  'Board detected, but no stones found. Try higher sensitivity or mark manually.'
                )
            );
            return;
          }
          setAutoTraceStatus(
            t(
              'AI 未能完整辨識棋盤四角，請手動拖曳角點對齊。',
              'Could not detect board corners. Drag the corner handles to align.'
            )
          );
        } catch (mokuError) {
          console.warn('Moku AI board recognition failed, falling back to classic sampler', mokuError);
          setMokuDownloadPercent(null);
          setHasMokuCache(false);
        }
      }

      const classicSensitivity = Math.round(((mokuSensitivity - 0.5) / 0.5) * 100);
      const result = await recognizePhotoBoardFromImageUrl(targetUrl, boardSize, {
        ...getPhotoBoardRecognitionOptionsForSensitivity(
          Number.isFinite(classicSensitivity) ? classicSensitivity : DEFAULT_PHOTO_BOARD_RECOGNITION_SENSITIVITY
        ),
      });
      setStones(result.stones);
      setStep('stones');
      setAutoTraceStatus(
        result.total > 0
          ? t(
            `已使用備援模式辨識 ${result.total} 顆棋子，匯入前請先檢查。`,
            `Fallback traced ${result.total} stone${result.total === 1 ? '' : 's'}. Review before importing.`
          )
          : t(
            '沒有偵測到棋子。請調整角點後再試，或手動標記。',
            'No stones detected. Adjust corners or mark manually.'
          )
      );
    } catch (error) {
      console.warn('Photo board auto trace failed', error);
      setAutoTraceStatus(
        t('無法自動辨識這張照片，請手動調整角點或標記棋子。', 'Could not auto trace this photo. Adjust corners or mark stones manually.')
      );
    } finally {
      setMokuDownloadPercent(null);
      setIsAutoTracing(false);
      suppressRemapRef.current = false;
    }
  }, [boardSize, formatMokuProgress, mokuSensitivity, photoUrl, t]);

  React.useEffect(() => {
    if (!photoUrl) {
      autoRecognizedUrlRef.current = null;
      return;
    }
    if (typeof Worker === 'undefined') return;
    if (autoRecognizedUrlRef.current === photoUrl) return;
    autoRecognizedUrlRef.current = photoUrl;
    void autoTracePhoto(photoUrl);
  }, [autoTracePhoto, photoUrl]);

  // 拖曳角點或改靈敏度：用快取推論結果重映射，不必重跑 ONNX。
  React.useEffect(() => {
    if (suppressRemapRef.current || !hasMokuCache || !cornerFractions || !areCornersUsable(cornerFractions)) {
      return;
    }
    const remapped = refilterCachedMokuRecognition(boardSize, {
      sensitivity: mokuSensitivity,
      overrideCorners: cornerFractions,
    });
    if (remapped) setStones(remapped.stones);
  }, [boardSize, cornerFractions, hasMokuCache, mokuSensitivity]);

  const updateBoardSize = (next: BoardSize) => {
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

  const clearBoard = () => setStones(makeEmptyStones(boardSize));

  const importBoard = (analyze: boolean) => {
    if (counts.total === 0 || komi === null) return;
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
        <label className="flex items-center gap-2 text-sm">
          <span className="text-[var(--ui-text-muted)]">{t('棋盤大小', 'Board size')}</span>
          <select
            className="ui-input min-h-10 rounded-md px-2"
            value={boardSize}
            onChange={(event) => updateBoardSize(Number(event.target.value) as BoardSize)}
            data-photo-board-size="true"
          >
            {BOARD_SIZES.map((size) => (
              <option key={size} value={size}>{`${size}x${size}`}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-[var(--ui-text-muted)]">{t('貼目', 'Komi')}</span>
          <input
            className="ui-input min-h-10 w-20 rounded-md px-2"
            value={komiText}
            onChange={(event) => setKomiText(event.target.value)}
            inputMode="decimal"
          />
        </label>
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
              className={stepButtonClass(step === 'corners')}
              onClick={() => setStep('corners')}
              data-photo-board-mobile-tab="photo"
              data-photo-board-step-tab="corners"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">1</span>
              <span>{t('對齊角點', 'Align corners')}</span>
            </button>
            <button
              type="button"
              className={stepButtonClass(step === 'stones')}
              onClick={() => setStep('stones')}
              data-photo-board-mobile-tab="trace"
              data-photo-board-step-tab="stones"
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--ui-surface)] text-[0.6875rem]">2</span>
              <span>{t('校準棋子', 'Calibrate stones')}</span>
              <span className="rounded-full bg-[var(--ui-surface)] px-1.5 py-0.5 text-[0.625rem] text-[var(--ui-text-muted)]">{counts.total}</span>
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
              <button
                type="button"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[var(--ui-border)] px-3 text-sm"
                onClick={() => void autoTracePhoto()}
                disabled={isAutoTracing}
                data-photo-board-auto-trace="true"
              >
                {isAutoTracing ? t('辨識中…', 'Detecting...') : t('重新自動辨識', 'Re-detect')}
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
              onPhotoNaturalSize={(size) => {
                setCornerFractions((current) => current ?? defaultCornerFractions(size.width, size.height));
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
                {t('對齊完成後切換到「校準棋子」檢查結果', 'After aligning corners, switch to Calibrate stones to review')}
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
          disabled={counts.total === 0 || komi === null}
          onClick={() => importBoard(true)}
          title={importBoardTitle}
          data-photo-board-import="true"
          data-photo-board-import-mode="analyze"
        >
          {t('匯入為 SGF', 'Import as SGF')}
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
        />
      ) : null}
    </div>
  );
};
