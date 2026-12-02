import type { KataGoBackendPreference } from '../types';
import { isSmallKataGoModel } from '../engine/katago/modelDefaults';
import type { UiLanguage } from './uiText';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface EngineActivityPresentationArgs {
  status: EngineStatus;
  error?: string | null;
  isAiThinking: boolean;
  isGameAnalysisRunning: boolean;
  isContinuousAnalysis: boolean;
  isAnalysisMode: boolean;
  modelUrl?: string | null;
  modelName?: string | null;
  lang?: UiLanguage;
}

export interface EngineActivityPresentation {
  state: 'loading' | 'running' | 'ready' | 'error';
  label: string;
}

export function getEngineActivityPresentation(
  args: EngineActivityPresentationArgs,
): EngineActivityPresentation {
  const zh = args.lang === 'zh-TW';
  if (args.error) return { state: 'error', label: zh ? '引擎錯誤' : 'Engine error' };
  if (args.status === 'loading') {
    return { state: 'loading', label: zh ? ENGINE_LOADING_LABEL_ZH : ENGINE_LOADING_LABEL };
  }
  if (args.isAiThinking) return { state: 'running', label: zh ? 'AI 思考中…' : 'AI thinking…' };
  if (args.isGameAnalysisRunning || args.isContinuousAnalysis) {
    return { state: 'running', label: zh ? '分析中…' : 'Analyzing…' };
  }
  if (args.isAnalysisMode) return { state: 'ready', label: zh ? '分析模式' : 'Analysis mode' };
  if (isSmallKataGoModel(args.modelUrl, args.modelName)) {
    return { state: 'ready', label: zh ? '測試模型就緒' : 'Test model ready' };
  }
  return { state: 'ready', label: zh ? 'KataGo 就緒' : 'KataGo ready' };
}

/**
 * What the engine's loading state is called wherever there is room for a
 * sentence. `stateLabel` below stays the bare word because it is set beside the
 * backend name in a status chip ("Loading · WebGPU"); these are the surfaces
 * that spell it out. Three wordings were in use, and the header pill's "Loading
 * model" and the note panel's "Loading engine..." were on screen together.
 *
 * "Model", not "engine": the state means the net is not resident yet, not that
 * a request is in flight — see the note beside `engineStatus: 'loading'` in
 * gameStore.
 */
export const ENGINE_LOADING_LABEL = 'Loading model';
export const ENGINE_LOADING_LABEL_ZH = '載入模型中';

export interface EngineStatusSummaryArgs {
  status: EngineStatus;
  error?: string | null;
  requestedBackend: KataGoBackendPreference | string;
  activeBackend?: string | null;
  modelLabel?: string | null;
  modelUrl?: string | null;
  /** Why the engine is not on the requested backend, from the worker. */
  backendNote?: string | null;
  lang?: UiLanguage;
}

export interface EngineStatusSummary {
  stateLabel: string;
  activeBackendLabel: string;
  requestedBackendLabel: string;
  modelSource: string;
  isFallback: boolean;
  reasonLabel: string;
  compactLabel: string;
  title: string;
  dotClass: string;
  tone: 'default' | 'error';
}

export function formatEngineBackendLabel(backend: string | null | undefined): string {
  const normalized = backend?.trim().toLowerCase();
  switch (normalized) {
    case 'webgpu':
      return 'WebGPU';
    case 'webgpu-gc':
      return 'WebGPU GC';
    case 'wasm':
      return 'CPU (WASM)';
    case 'cpu':
      return 'CPU';
    case 'tensorflow':
    case 'tfjs':
      return 'TensorFlow.js';
    case 'webnn':
      return 'WebNN';
    case 'native':
    case 'native-gpu':
      return 'Native GPU';
    case 'native-cpu':
      return 'Native CPU';
    case 'pytorch':
      return 'PyTorch';
    case '':
    case undefined:
      return 'Not loaded';
    default:
      return backend ?? 'Not loaded';
  }
}

function isBundledModelPath(modelUrl: string): boolean {
  const cleanUrl = modelUrl.split('#')[0]?.split('?')[0] ?? modelUrl;
  const segments = cleanUrl.split('/').filter(Boolean);
  const startsWithModels = segments[0] === 'models';
  const hasSingleBaseBeforeModels = segments.length >= 3 && segments[1] === 'models';

  if (startsWithModels) return true;
  if (!hasSingleBaseBeforeModels) return false;

  // Avoid misclassifying common filesystem-style paths as app-public assets.
  return !['Users', 'home', 'Volumes', 'tmp', 'var', 'opt'].includes(segments[0]!);
}

export function getEngineModelSource(modelUrl: string | null | undefined): string {
  const rawUrl = modelUrl?.trim();
  if (!rawUrl) return 'Unknown';
  if (rawUrl.startsWith('blob:')) return 'Uploaded';
  if (/^https?:\/\//i.test(rawUrl)) return 'Remote';
  if (/^file:/i.test(rawUrl)) return 'Local';
  if (isBundledModelPath(rawUrl)) return 'Bundled';
  return 'Local';
}

function getEngineBackendReason(args: {
  status: EngineStatus;
  error?: string | null;
  requestedBackendLabel: string;
  activeBackendLabel: string;
  activeBackend?: string | null;
  isFallback: boolean;
  backendNote?: string | null;
  lang?: UiLanguage;
}): string {
  const zh = args.lang === 'zh-TW';
  if (args.error) {
    return args.isFallback
      ? (zh
        ? `${args.requestedBackendLabel} 失敗；目前改用 ${args.activeBackendLabel}。`
        : `${args.requestedBackendLabel} failed; ${args.activeBackendLabel} is the active fallback.`)
      : (zh
        ? `${args.activeBackendLabel} 啟動失敗。`
        : `${args.activeBackendLabel} failed to start.`);
  }

  if (args.status === 'loading') {
    return zh
      ? `正在載入 ${args.activeBackendLabel} 分析。`
      : `Loading ${args.activeBackendLabel} analysis.`;
  }

  if (args.isFallback) {
    return args.backendNote
      ? `${args.backendNote}.`
      : (zh
        ? `已請求 ${args.requestedBackendLabel}；目前執行 ${args.activeBackendLabel}。`
        : `${args.requestedBackendLabel} was requested; ${args.activeBackendLabel} is running.`);
  }

  const normalized = args.activeBackend?.trim().toLowerCase();
  if (normalized === 'webgpu' || normalized === 'webgpu-gc') {
    return zh ? '瀏覽器 GPU 加速已啟用。' : 'Browser GPU acceleration is active.';
  }
  if (normalized === 'wasm') {
    return zh
      ? '相容的 CPU 分析路徑；比 WebGPU 慢，但支援範圍較廣。'
      : 'Compatible CPU analysis path; slower than WebGPU but broadly supported.';
  }
  if (normalized === 'cpu') {
    return zh
      ? '已選擇純 CPU 分析路徑以追求最大相容性。'
      : 'Plain CPU analysis path selected for maximum compatibility.';
  }
  if (!normalized) {
    return zh ? '開始分析時會啟動分析引擎。' : 'Analysis engine will start when analysis runs.';
  }
  return zh
    ? `目前使用 ${args.activeBackendLabel} 分析路徑。`
    : `${args.activeBackendLabel} analysis path is active.`;
}

export function getEngineStatusSummary(args: EngineStatusSummaryArgs): EngineStatusSummary {
  const zh = args.lang === 'zh-TW';
  const hasLoadedBackend = !!args.activeBackend?.trim();
  const hasConfiguredModel = !!args.modelLabel?.trim();
  const reportsReadyWhileIdle = args.status === 'idle' && (hasLoadedBackend || hasConfiguredModel);
  const stateLabel = args.error
    ? (zh ? '錯誤' : 'Error')
    : args.status === 'loading'
      ? (zh ? '載入中' : 'Loading')
      : args.status === 'ready' || reportsReadyWhileIdle
        ? (zh ? '就緒' : 'Ready')
        : (zh ? '待命' : 'Idle');
  const activeBackend = args.activeBackend ?? args.requestedBackend;
  const activeBackendLabel = formatEngineBackendLabel(activeBackend);
  const requestedBackendLabel = formatEngineBackendLabel(args.requestedBackend);
  const isFallback = !!args.activeBackend && args.activeBackend !== args.requestedBackend;
  const stateDisplay = isFallback
    ? (zh ? `${stateLabel}（備援）` : `${stateLabel} fallback`)
    : stateLabel;
  // Model names are long developer detail (often a training-run hash); the
  // compact label stays at state · backend and the title carries the model.
  const parts = [stateDisplay, activeBackendLabel];
  const modelSourceRaw = getEngineModelSource(args.modelUrl);
  const modelSource = zh
    ? ({ Bundled: '內建', Uploaded: '已上傳', Remote: '遠端', Local: '本機', Unknown: '未知' } as Record<string, string>)[modelSourceRaw] ?? modelSourceRaw
    : modelSourceRaw;
  const isReady = stateLabel === 'Ready' || stateLabel === '就緒';
  const reasonLabel = getEngineBackendReason({
    status: args.status,
    error: args.error,
    requestedBackendLabel,
    activeBackendLabel,
    activeBackend: args.activeBackend,
    isFallback,
    backendNote: args.backendNote,
    lang: args.lang,
  });
  const titleLines = zh
    ? [
        `狀態：${stateLabel}`,
        reportsReadyWhileIdle ? '活動：待命' : '',
        `後端：${activeBackendLabel}`,
        isFallback ? `請求：${requestedBackendLabel}` : '',
        args.modelLabel ? `模型：${args.modelLabel}` : '',
        isSmallKataGoModel(args.modelUrl, args.modelLabel)
          ? '目前為輕量測試模型。正式覆盤請到設定 → AI 選擇更強權重。'
          : '',
        `來源：${modelSource}`,
        reasonLabel ? `原因：${reasonLabel}` : '',
        args.error ? `錯誤：${args.error}` : '',
      ]
    : [
        `State: ${stateLabel}`,
        reportsReadyWhileIdle ? 'Activity: Idle' : '',
        `Backend: ${activeBackendLabel}`,
        isFallback ? `Requested: ${requestedBackendLabel}` : '',
        args.modelLabel ? `Model: ${args.modelLabel}` : '',
        isSmallKataGoModel(args.modelUrl, args.modelLabel)
          ? 'Lightweight test model. Choose stronger weights in Settings → AI for serious review.'
          : '',
        `Source: ${modelSource}`,
        reasonLabel ? `Reason: ${reasonLabel}` : '',
        args.error ? `Error: ${args.error}` : '',
      ];

  return {
    stateLabel,
    activeBackendLabel,
    requestedBackendLabel,
    modelSource,
    isFallback,
    reasonLabel,
    compactLabel: parts.join(' · '),
    title: titleLines.filter(Boolean).join('\n'),
    dotClass: args.error
      ? 'bg-red-500'
      : args.status === 'loading'
        ? 'bg-yellow-400'
        : isReady
          ? 'bg-green-400'
          : 'bg-slate-500',
    tone: args.error ? 'error' : 'default',
  };
}
