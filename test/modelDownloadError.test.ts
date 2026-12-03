import { describe, expect, it } from 'vitest';
import {
  MODEL_CORS_DOWNLOAD_HINT,
  MODEL_CORS_DOWNLOAD_HINT_ZH,
  MODEL_MISSING_LOCAL_HINT,
  MODEL_MISSING_LOCAL_HINT_ZH,
  describeModelDownloadError,
  isModelFetchFailureMessage,
} from '../src/utils/modelDownloadError';

describe('model download errors', () => {
  it('explains a CORS block in terms of controls that exist', () => {
    expect(describeModelDownloadError(new TypeError('Failed to fetch'))).toBe(MODEL_CORS_DOWNLOAD_HINT);
    expect(describeModelDownloadError(new TypeError('failed to fetch'))).toBe(MODEL_CORS_DOWNLOAD_HINT);
    expect(describeModelDownloadError(new TypeError('Failed to fetch'), 'zh-TW')).toBe(MODEL_CORS_DOWNLOAD_HINT_ZH);
  });

  it('explains a missing same-origin strong model without blaming CORS', () => {
    expect(describeModelDownloadError(new Error('Failed to fetch model: 404 Not Found'))).toBe(
      MODEL_MISSING_LOCAL_HINT,
    );
    expect(describeModelDownloadError(new Error('Failed to fetch model: 404 Not Found'), 'zh-TW')).toBe(
      MODEL_MISSING_LOCAL_HINT_ZH,
    );
  });

  /**
   * Official model rows offer "Download" (top-level navigation) and the panel
   * has "Upload Weights". Naming either is fine; naming a control that is not
   * there is not.
   */
  it('names download and upload controls that exist in settings', () => {
    expect(MODEL_CORS_DOWNLOAD_HINT).toContain('Download');
    expect(MODEL_CORS_DOWNLOAD_HINT).toContain('Upload Weights');
    expect(MODEL_CORS_DOWNLOAD_HINT_ZH).toContain('下載');
    expect(MODEL_CORS_DOWNLOAD_HINT_ZH).toContain('上傳權重檔');
  });

  it('passes any other failure through unchanged', () => {
    expect(describeModelDownloadError(new Error('Out of storage'))).toBe('Out of storage');
    expect(describeModelDownloadError('Network timed out')).toBe('Network timed out');
  });

  it('says something when there is nothing to say', () => {
    expect(describeModelDownloadError(null)).toBe('Download failed.');
    expect(describeModelDownloadError(undefined)).toBe('Download failed.');
  });

  it('recognizes opaque fetch failures from the engine worker', () => {
    expect(isModelFetchFailureMessage('Failed to fetch')).toBe(true);
    expect(isModelFetchFailureMessage('Failed to fetch model: 404 Not Found')).toBe(true);
    expect(isModelFetchFailureMessage('Out of memory')).toBe(false);
  });
});
