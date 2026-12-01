import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PhotoBoardModal } from '../src/components/PhotoBoardModal';
import { useGameStore } from '../src/store/gameStore';
import type { BoardState } from '../src/types';

function boardWithStone(size: number, x: number, y: number, stone: 'black' | 'white'): BoardState {
  const board: BoardState = Array.from({ length: size }, () => Array.from({ length: size }, () => null));
  board[y]![x] = stone;
  return board;
}

const setAppLocale = (appLocale: 'zh-TW' | 'en') => {
  useGameStore.setState((state) => ({ settings: { ...state.settings, appLocale } }));
};

describe('PhotoBoardModal', () => {
  afterEach(() => {
    setAppLocale('zh-TW');
  });

  it('renders current-board diff markers on the trace grid', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
        currentBoard={boardWithStone(9, 0, 0, 'black')}
        currentPlayer="white"
      />,
    );

    expect(html).toContain('data-photo-board-delta-summary="true"');
    expect(html).toContain('data-photo-board-delta-legend="true"');
    expect(html).toContain('拍照辨識差異圖例');
    expect(html).toContain('標記多出的棋子');
    expect(html).toContain('標記缺少的棋子');
    expect(html).toContain('data-photo-board-delta-toggle="true"');
    expect(html).toContain('疊層開');
    expect(html).toContain('data-photo-board-delta-overlay="removed"');
    expect(html).toContain('data-photo-board-delta-marker="removed"');
    expect(html).toContain('data-photo-board-delta-player="black"');
    expect(html).toContain('data-photo-board-delta-list="true"');
    expect(html).toContain('data-photo-board-delta-list-item="removed"');
    expect(html).toContain('-B: 1');
    expect(html).toContain('-B A9');
  });

  it('names source controls and surfaces the selected photo source', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain("'用相機拍攝棋盤', 'Take board photo with camera'");
    expect(source).toContain("'未偵測到可拍照的相機', 'No camera detected for board photo'");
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
    expect(source).toContain('data-photo-board-camera-unavailable="true"');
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
    const styles = readFileSync('src/index.css', 'utf8');

    expect(html).toContain('data-photo-board-empty-source="true"');
    expect(html).toContain('data-photo-board-empty="true"');
    expect(html).toContain('尚未選擇棋盤照片');
    expect(styles).toMatch(/data-photo-board-empty-source='true'[\s\S]*?min-height: 7rem;[\s\S]*?data-photo-board-footer='true'\]\[data-photo-board-empty='true'\] button:disabled[\s\S]*?display: none;/);
    expect(styles).toMatch(/@media \(max-width: 1023px\) and \(orientation: landscape\)[\s\S]*?data-photo-board-empty-source='true'[\s\S]*?min-height: 4\.5rem;/);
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

    expect(html).toContain('data-photo-board-clear="true"');
    expect(html).toContain('title="沒有可清除的標記"');
    expect(html).toContain('data-photo-board-import="true"');
    expect(html).toContain('title="先標記至少一顆棋子，才能匯入盤面"');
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
    expect(html).toContain('匯入並分析');
  });

  it('wires the import button to analysis-on-import', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');

    expect(source).toContain('onClick={() => importBoard(true)}');
    expect(source).toContain('void onImportSgf(sgf, { analyze });');
    expect(layout).toContain('options?: PhotoBoardImportOptions');
    expect(layout).toContain('useGameStore.getState().toggleAnalysisMode();');
  });

  it('keeps the disabled import button visible in the empty footer state', () => {
    const styles = readFileSync('src/index.css', 'utf8');

    expect(styles).toContain("button:disabled:not([data-photo-board-import='true'])");
  });

  it('puts auto trace on the photo step, ahead of the trace grid', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );
    const photoPanel = html.indexOf('data-photo-board-panel="photo"');
    const autoTrace = html.indexOf('data-photo-board-auto-trace="true"');
    const tracePanel = html.indexOf('data-photo-board-panel="trace"');

    expect(photoPanel).toBeGreaterThan(-1);
    expect(autoTrace).toBeGreaterThan(photoPanel);
    expect(autoTrace).toBeLessThan(tracePanel);
    expect(html).toContain('data-photo-board-auto-row="true"');
  });

  it('advertises keyboard shortcuts for trace tools', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('title="標記黑子（1 或 B）"');
    expect(html).toContain('aria-keyshortcuts="1 B"');
    expect(html).toContain('title="標記白子（2 或 W）"');
    expect(html).toContain('aria-keyshortcuts="2 W"');
    expect(html).toContain('title="清除標記（3 或 E）"');
    expect(html).toContain('aria-keyshortcuts="3 E"');
    expect(html).toMatch(/aria-pressed="true"[^>]*title="標記黑子（1 或 B）"/);
    expect(html).toMatch(/aria-pressed="false"[^>]*title="標記白子（2 或 W）"/);
    expect(html).toMatch(/aria-pressed="false"[^>]*title="清除標記（3 或 E）"/);
  });

  it('renders trace board transform controls for orientation correction', () => {
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('aria-label="標記盤面方向"');
    expect(html).toContain('data-photo-board-transform="rotate-left"');
    expect(html).toContain('aria-label="標記盤面向左轉"');
    expect(html).toContain('data-photo-board-transform="rotate-right"');
    expect(html).toContain('aria-label="標記盤面向右轉"');
    expect(html).toContain('data-photo-board-transform="flip-horizontal"');
    expect(html).toContain('aria-label="標記盤面水平翻轉"');
    expect(html).toContain('data-photo-board-transform="flip-vertical"');
    expect(html).toContain('aria-label="標記盤面垂直翻轉"');
    expect(html).toContain('data-photo-board-transform="swap-colors"');
    expect(html).toContain('aria-label="交換標記棋子顏色"');
    expect(html).toContain('title="先標記棋子，才能調整方向"');
    expect(html).toContain('title="先標記棋子，才能交換顏色"');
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
    expect(source).toContain('getPhotoBoardRecognitionOptionsForSensitivity(autoTraceSensitivity)');
    expect(html).toContain('data-photo-board-auto-trace="true"');
    expect(html).toContain('data-photo-board-auto-trace-sensitivity="true"');
    expect(html).toContain('data-photo-board-auto-trace-sensitivity-value="true"');
    expect(html).toContain('自動辨識靈敏度');
    expect(html).toContain('請先選擇棋盤照片');
    expect(html).toContain('disabled=""');
  });

  it('renders photo underlay alignment controls for tracing angled photos', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');
    const html = renderToStaticMarkup(
      <PhotoBoardModal
        onClose={() => undefined}
        onImportSgf={() => undefined}
        defaultBoardSize={9}
        defaultKomi={6.5}
      />,
    );

    expect(html).toContain('data-photo-board-photo-align="true"');
    expect(html).toContain('aria-label="照片疊層縮放"');
    expect(html).toContain('data-photo-board-photo-zoom="true"');
    expect(html).toContain('aria-label="照片疊層水平位置"');
    expect(html).toContain('data-photo-board-photo-offset-x="true"');
    expect(html).toContain('aria-label="照片疊層垂直位置"');
    expect(html).toContain('data-photo-board-photo-offset-y="true"');
    expect(html).toContain('data-photo-board-photo-rotate="left"');
    expect(html).toContain('data-photo-board-photo-rotate="right"');
    expect(html).toContain('data-photo-board-photo-reset="true"');
    expect(html).toContain('data-photo-board-photo-rotation="true"');
    expect(source).toContain('setPhotoZoom(1);');
    expect(source).toContain('setPhotoOffsetX(0);');
    expect(source).toContain('setPhotoOffsetY(0);');
    expect(source).toContain('setPhotoRotation(0);');
    expect(source).toContain('objectPosition: `${50 + photoOffsetX}% ${50 + photoOffsetY}%`');
    expect(source).toContain('transform: `scale(${photoZoom}) rotate(${photoRotation}deg)`');
  });

  it('keeps keyboard trace-tool changes available for the next paint', () => {
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('if (cameraCaptureOpen) return;');
    expect(source).toContain('}, [cameraCaptureOpen, setTraceTool]);');
    expect(source).toContain('toolRef.current = nextTool');
    expect(source).toContain('getPhotoBoardTracePaintValue(stones[index] ?? null, toolRef.current)');
    expect(source).toContain('activeElement.blur()');
  });

  it('resolves its language from the app locale and keeps English as the other option', () => {
    // renderToStaticMarkup reads zustand's server snapshot (the initial state),
    // so the locale switch is asserted on the source and the resolver, not on
    // a rendered English page.
    const source = readFileSync('src/components/PhotoBoardModal.tsx', 'utf8');

    expect(source).toContain('resolveUiLanguage(appLocale) === \'en\'');
    expect(source).toContain("t('拍照辨識棋盤', 'Photo Board')");
    expect(source).toContain("t('匯入並分析', 'Import & analyze')");
    expect(source).toContain("t('尚未選擇棋盤照片', 'No board photo selected')");
  });
});
