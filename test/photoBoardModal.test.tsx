import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PhotoBoardModal } from '../src/components/PhotoBoardModal';
import { useGameStore } from '../src/store/gameStore';

const setAppLocale = (appLocale: 'zh-TW' | 'en') => {
  useGameStore.setState((state) => ({ settings: { ...state.settings, appLocale } }));
};

describe('PhotoBoardModal', () => {
  afterEach(() => {
    setAppLocale('zh-TW');
  });

  it('names source controls and surfaces the selected photo source', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain("'用相機拍攝棋盤', 'Take board photo with camera'");
    expect(source).toContain("aria-label={t('選擇棋盤照片檔案', 'Choose board photo file')}");
    expect(source).toContain('data-photo-board-source-name="true"');
  });

  it('opens a live camera capture path before falling back to the capture input', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(source).toContain('CameraCaptureModal');
    expect(source).toContain('liveCameraSupported');
    expect(source).toContain('setCameraCaptureOpen(true)');
    expect(source).toContain('cameraInputRef.current?.click();');
    expect(source).toContain('data-photo-board-live-camera={liveCameraSupported}');
    expect(html).not.toContain('data-camera-capture-modal="true"');
  });

  it('marks the camera source unavailable when no camera is detected', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('detectCameraAvailability');
    expect(source).toContain('data-photo-board-camera-state={cameraAvailability}');
    expect(source).toContain("cameraAvailability === 'unavailable' && !liveCameraSupported");
    expect(source).toContain('disabled={cameraUnavailable}');
    expect(source).toContain('data-photo-board-camera-unavailable={cameraUnavailable ? \'true\' : undefined}');
    expect(source).toContain('未偵測到相機。');
  });

  it('resets hidden photo inputs so the same image can be selected again', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('handlePhotoInputChange');
    expect(source).toContain("event.currentTarget.value = ''");
    expect(source).toContain('onChange={handlePhotoInputChange}');
  });

  it('rejects unsupported photo formats before creating a preview', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('PHOTO_BOARD_IMAGE_ACCEPT');
    expect(source).toContain("t('棋盤照片必須是 JPG、PNG、WebP 或 BMP。'");
    expect(source).toContain('if (!isPhotoBoardImageFile(file))');
    expect(source).toContain('setPhotoUrl(null);');
    expect(source).toContain('accept={PHOTO_BOARD_IMAGE_ACCEPT}');
    expect(source).toContain('id="photo-board-photo-error"');
    expect(source).toContain('role="alert"');
    expect(source).toContain('aria-live="assertive"');
    expect(source).toContain('data-photo-board-photo-error="true"');
  });

  it('renders a clear empty state before a photo source is selected', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('data-photo-board-empty-source="true"');
    expect(html).toContain('data-photo-board-empty="true"');
    expect(html).toContain('尚未選擇棋盤照片');
    expect(html).toContain('棋盤圖片辨識');
  });

  it('exposes kayago-style two-step calibration labels in source', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    expect(source).toContain("t('對齊角點（進階）', 'Align corners (advanced)')");
    expect(source).toContain("t('校準棋子', 'Calibrate stones')");
    expect(source).toContain("t('匯入為 SGF', 'Import as SGF')");
    expect(source).toContain("t('添加到棋盤', 'Add to board')");
    expect(source).toContain('PhotoBoardCalibrationView');
    expect(source).toContain('MOKU_DEFAULT_SENSITIVITY');
  });

  it('exposes the selected next player as pressed', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('aria-label="下一手顏色"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>黑下一手/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>白下一手/);
  });

  it('explains unavailable footer actions before stones are traced', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('data-photo-board-import="true"');
    expect(html).toContain('title="先標記至少一顆棋子，才能匯入盤面"');
    expect(html).toContain('匯入為 SGF');
  });

  it('keeps the import-and-analyze button rendered before any stone is traced', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );
    const importButton = html.match(/<button[^>]*data-photo-board-import="true"[^>]*>/)?.[0] ?? '';

    expect(importButton).toContain('data-photo-board-import-mode="analyze"');
    expect(importButton).toContain('disabled');
  });

  it('wires the import button to analysis-on-import', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');

    expect(source).toContain('onClick={() => importBoard(true)}');
    expect(source).toContain('void onImportSgf(sgf, { analyze });');
    expect(layout).toContain('options?: PhotoBoardImportOptions');
    expect(layout).toContain('useGameStore.getState().toggleAnalysisMode();');
  });

  it('is full-board only: no partial-mode, OpenCV, or classical cascade in auto-lock', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).not.toContain('data-photo-board-partial-mode="true"');
    expect(html).not.toContain('data-photo-board-scan-mode="true"');
    expect(html).not.toContain('data-photo-board-opencv-toggle="true"');
    expect(html).not.toContain('局部題圖');
    expect(html).not.toContain('OpenCV');
    expect(source).not.toContain('recognizeTsumegoFromImageUrl');
    expect(source).not.toContain('setScannerEnableOpenCv');
    // 對齊 Kaya：自動鎖定只跑 Moku，不串棋子團／Canvas 備援
    expect(source).not.toContain('recognizeStoneClusterBoardFromImageUrl');
    expect(source).not.toContain('recognizeCanvasFullBoardFromImageUrl');
    expect(source).not.toContain('isAutoLockCornerQualityOk');
    expect(source).not.toContain('diagnoseAutoLockCornerQuality');
    expect(source).toContain("kind: 'full'");
    expect(source).toContain("t('匯入為 SGF', 'Import as SGF')");
    // 一次鎖定後直進校準棋子（不要停在對齊角點把棋子標記藏起來）
    expect(source).toContain("已鎖定盤面（${mokuFilled} 子）。請檢查後匯入。");
    expect(source).toContain('autoTracePhotoRef.current(objectUrl, false)');
    expect(source).toContain('loadedInitialFileRef');
    // Layout 仍保留 localSolve 接線，供日後重啟局部功能（見 docs/PARTIAL_SCAN_DEFERRED.md）
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');
    expect(layout).toContain('localSolve?.autoFrame');
  });

  it('keeps size suggestion chip and re-estimate corners for full-board scans', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(source).toContain('data-photo-board-size-suggestion');
    expect(source).toContain('data-photo-board-apply-size');
    expect(source).toContain('data-photo-board-reestimate-corners');
    expect(source).toContain("t('套用', 'Apply')");
    expect(source).toContain("t('重新估角', 'Re-estimate corners')");
    expect(source).toContain('推測為');
    expect(source).toContain("updateBoardSize(Number(event.target.value) as BoardSize, 'manual')");
    expect(source).toContain("sizeSourceRef.current = source");
    expect(html).toContain('data-photo-board-size="true"');
  });

  it('keeps the disabled import button visible in the empty footer state', () => {
    const styles = readFileSync('src/index.css', 'utf8');
    expect(styles).toContain("button:disabled:not([data-photo-board-import='true'])");
  });

  it('advertises keyboard shortcuts for stone tools', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    expect(source).toContain("t('標記黑子（1 或 B）', 'Mark black (1 or B)')");
    expect(source).toContain('aria-keyshortcuts="1 B"');
    expect(source).toContain("t('標記白子（2 或 W）', 'Mark white (2 or W)')");
    expect(source).toContain('aria-keyshortcuts="2 W"');
    expect(source).toContain("t('清除標記（3 或 E）', 'Erase mark (3 or E)')");
    expect(source).toContain('aria-keyshortcuts="3 E"');
  });

  it('offers auto tracing only after a photo source is available', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(source).toContain('recognizePhotoBoardFromImageUrl');
    expect(source).toContain('recognizePhotoBoardWithMoku');
    expect(source).toContain('data-photo-board-auto-trace="true"');
    expect(html).toContain('尚未選擇棋盤照片');
  });

  it('keeps keyboard stone-tool changes available for the next paint', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('if (cameraCaptureOpen) return;');
    expect(source).toContain('}, [cameraCaptureOpen, setTraceTool]);');
    expect(source).toContain('toolRef.current = nextTool');
    expect(source).toContain('getPhotoBoardTracePaintValue(current, toolRef.current)');
  });

  it('resolves its language from the app locale and keeps English as the other option', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain("resolveUiLanguage(appLocale) === 'en'");
    expect(source).toContain("t('棋盤圖片辨識', 'Board Image Recognition')");
    expect(source).toContain("t('匯入為 SGF', 'Import as SGF')");
    expect(source).toContain("t('尚未選擇棋盤照片', 'No board photo selected')");
  });
});
