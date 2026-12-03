import React from 'react';
import { FaCamera, FaTimes } from 'react-icons/fa';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { CameraGuideOverlay } from '../features/scanner/cameraGuideOverlay';
import type { ScanGuideMode } from '../features/scanner/types';
import { getObjectCoverSourceRect } from '../utils/objectCoverCrop';

interface CameraCaptureModalProps {
  onCapture: (file: File) => void;
  onClose: () => void;
  /** 取景 SVG 引導；未傳則不顯示網格 */
  guideMode?: ScanGuideMode;
  /** 介面語言：預設繁中 */
  locale?: 'zh' | 'en';
}

const CAMERA_ACCESS_ERROR_ZH = '無法存取相機。';
const CAMERA_ACCESS_ERROR_EN = 'Could not access the camera.';
const CAMERA_UNAVAILABLE_ERROR_ZH = '此瀏覽器不支援即時相機拍攝。';
const CAMERA_UNAVAILABLE_ERROR_EN = 'Live camera capture is unavailable in this browser.';
const CAMERA_NOT_READY_ERROR_ZH = '相機預覽尚未就緒。';
const CAMERA_NOT_READY_ERROR_EN = 'Camera preview is not ready yet.';
const CAMERA_FRAME_ERROR_ZH = '無法擷取相機畫面。';
const CAMERA_FRAME_ERROR_EN = 'Could not capture a camera frame.';

const stopCameraStream = (stream: MediaStream | null) => {
  stream?.getTracks().forEach((track) => track.stop());
};

const makeCameraPhotoFileName = () => `board-photo-${Date.now()}.jpg`;

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  onCapture,
  onClose,
  guideMode,
  locale = 'zh',
}) => {
  const isEn = locale === 'en';
  const t = React.useCallback((zh: string, en: string) => (isEn ? en : zh), [isEn]);

  const videoRef = React.useRef<HTMLVideoElement>(null);
  const previewRef = React.useRef<HTMLDivElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const closedRef = React.useRef(false);
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  const [capturing, setCapturing] = React.useState(false);

  const stopCamera = React.useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    setStream(null);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    // The cleanup marks the modal closed; a remount (StrictMode runs effects
    // twice in development) has to reopen it, or every capture is discarded
    // and the shutter sticks on "Capturing...".
    closedRef.current = false;
    const mediaDevices = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;

    if (!mediaDevices?.getUserMedia) {
      setError(isEn ? CAMERA_UNAVAILABLE_ERROR_EN : CAMERA_UNAVAILABLE_ERROR_ZH);
      return () => undefined;
    }

    void mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          // 給 Safari 明確約束，避免拿到 0×0 或無法繪製的軌道
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then((nextStream) => {
        if (cancelled) {
          stopCameraStream(nextStream);
          return;
        }
        streamRef.current = nextStream;
        setStream(nextStream);
      })
      .catch(() => {
        if (!cancelled) setError(isEn ? CAMERA_ACCESS_ERROR_EN : CAMERA_ACCESS_ERROR_ZH);
      });

    return () => {
      cancelled = true;
      closedRef.current = true;
      stopCamera();
    };
  }, [isEn, stopCamera]);

  // 將串流綁到 <video> 並明確 play()：iOS Safari 常有 srcObject 已就緒但畫面全黑的情況。
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // 自動播放被擋時仍可能在使用者點 Capture 前靠 metadata 就緒；保留錯誤給取景失敗處理。
      });
    }

    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  const handleClose = React.useCallback(() => {
    closedRef.current = true;
    stopCamera();
    onClose();
  }, [onClose, stopCamera]);
  useEscapeToClose(handleClose);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>();

  const handleCapture = React.useCallback(() => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setError(isEn ? CAMERA_NOT_READY_ERROR_EN : CAMERA_NOT_READY_ERROR_ZH);
      return;
    }

    // 與 object-cover 預覽一致：只輸出畫面上看到的區域，避免「對齊引導框卻拍進大量框外空白」。
    const viewW = previewRef.current?.clientWidth || video.clientWidth || video.videoWidth;
    const viewH = previewRef.current?.clientHeight || video.clientHeight || video.videoHeight;
    const crop = getObjectCoverSourceRect(video.videoWidth, video.videoHeight, viewW, viewH);
    const outW = Math.max(1, Math.round(crop.sw));
    const outH = Math.max(1, Math.round(crop.sh));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const context = canvas.getContext('2d');
    if (!context) {
      setError(isEn ? CAMERA_FRAME_ERROR_EN : CAMERA_FRAME_ERROR_ZH);
      return;
    }

    setCapturing(true);
    context.drawImage(
      video,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      outW,
      outH,
    );
    canvas.toBlob(
      (blob) => {
        if (closedRef.current) return;
        setCapturing(false);
        if (!blob) {
          setError(isEn ? CAMERA_FRAME_ERROR_EN : CAMERA_FRAME_ERROR_ZH);
          return;
        }
        closedRef.current = true;
        stopCamera();
        onCapture(new File([blob], makeCameraPhotoFileName(), { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.92,
    );
  }, [isEn, onCapture, stopCamera]);

  const canCapture = ready && !capturing && !error;

  const guideHint = guideMode
    ? guideMode.kind === 'full'
      ? t(
          '請讓棋盤四邊貼近白框（盡量佔滿取景）後拍攝',
          'Fill the white frame with the board edges, then capture',
        )
      : t(
          '請將局部題圖對齊角落／中央白框後拍攝',
          'Align the tsumego with the corner/center frame, then capture',
        )
    : undefined;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 mobile-safe-inset mobile-safe-area-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
      data-camera-capture-modal="true"
    >
      <div className="ui-panel flex h-full max-h-[720px] w-full max-w-2xl flex-col overflow-hidden rounded-lg border shadow-xl">
        <div className="ui-bar flex items-center justify-between border-b border-[var(--ui-border)] px-3 py-2">
          <h3 id="camera-capture-title" className="flex items-center gap-2 text-base font-semibold text-[var(--ui-text)]">
            <FaCamera aria-hidden="true" />
            {t('相機拍攝', 'Camera')}
          </h3>
          <button
            type="button"
            className="ui-control grid place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            onClick={handleClose}
            aria-label={t('關閉相機', 'Close camera')}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        {/*
          預覽必須 absolute 填滿：iOS 上 video 用 h-full 在 flex/grid 裡常塌成 0 高，
          只看得到 bg-black，但 videoWidth 仍有值所以 Capture 仍成功。
        */}
        <div
          ref={previewRef}
          className="relative min-h-[50vh] flex-1 bg-black"
          data-camera-capture-preview="true"
        >
          {error ? (
            <div
              className="absolute inset-0 m-4 flex items-center justify-center"
              role="alert"
            >
              <div
                className="rounded-lg border border-[var(--ui-danger)] bg-[var(--ui-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--ui-danger)]"
                data-camera-capture-error="true"
              >
                {error}
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setReady(true)}
                onCanPlay={() => setReady(true)}
                onPlaying={() => setReady(true)}
                data-camera-capture-video="true"
              />
              {guideMode ? (
                <CameraGuideOverlay mode={guideMode} hint={guideHint} />
              ) : null}
            </>
          )}
        </div>

        <div className="ui-bar flex items-center justify-between gap-3 border-t border-[var(--ui-border)] px-3 py-3">
          <button
            type="button"
            className="min-h-11 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 py-2 text-sm font-semibold text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            onClick={handleClose}
          >
            {t('取消', 'Cancel')}
          </button>
          <button
            type="button"
            className="min-h-11 rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent)] px-4 py-2 text-sm font-semibold text-[var(--ui-accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleCapture}
            disabled={!canCapture}
            aria-label={t('拍攝棋盤照片', 'Capture board photo')}
            data-camera-capture-shutter="true"
          >
            {capturing ? t('拍攝中…', 'Capturing...') : t('拍攝', 'Capture')}
          </button>
        </div>
      </div>
    </div>
  );
};
