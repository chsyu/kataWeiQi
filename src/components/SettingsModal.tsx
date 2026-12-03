import React from 'react';
import { MAX_SEARCH_QUERY_LENGTH } from '../utils/searchTerms';
import { AnalysisModelNotice } from './AnalysisModelNotice';
import { shallow } from 'zustand/shallow';
import { useGameStore } from '../store/gameStore';
import { FaBolt, FaCheck, FaChevronDown, FaGlobe, FaMicrochip, FaTimes } from 'react-icons/fa';
import type { GameSettings } from '../types';
import { ENGINE_MAX_TIME_MS, ENGINE_MAX_VISITS } from '../engine/katago/limits';
import {
    KATAGO_HUMAN_MODEL_SIZE,
    KATAGO_HUMAN_MODEL_URL,
    KATAGO_LEGACY_REMOTE_B18_MODEL_NAME,
    KATAGO_LEGACY_REMOTE_B18_MODEL_SIZE,
    KATAGO_LEGACY_REMOTE_B18_MODEL_UPLOADED,
    KATAGO_LEGACY_REMOTE_B18_MODEL_URL,
    KATAGO_RECOMMENDED_MODEL_NAME,
    KATAGO_RECOMMENDED_MODEL_PATH,
    KATAGO_RECOMMENDED_MODEL_SIZE,
    KATAGO_RECOMMENDED_MODEL_UPLOADED,
    KATAGO_RECOMMENDED_MODEL_URL,
    KATAGO_SMALL_MODEL_PATH,
} from '../engine/katago/modelDefaults';
import { KATAGO_HUMAN_PROFILES } from '../engine/katago/searchParams';
import { describeHumanProfile } from '../utils/humanProfileLabel';
import { isLegacyGameEncoding } from '../utils/gameRecordImport';
import { publicUrl } from '../utils/publicUrl';
import { preferredScrollBehavior } from '../utils/mediaQuery';
import { BOARD_THEME_OPTIONS, getBoardTheme } from '../utils/boardThemes';
import { getEngineModelLabel } from '../utils/engineLabel';
import { RULES_OPTIONS } from '../utils/goRules';
import { describeAiStrength, estimateAiRank } from '../utils/aiStrength';
import {
  HANDICAP_PDA_LIMIT,
  automaticHandicapPda,
  clampHandicapPda,
  countRootHandicapStones,
  describeHandicapPda,
} from '../utils/handicapAi';
import { APP_LOCALE_OPTIONS } from '../utils/locales';
import { getUiText, resolveUiLanguage } from '../utils/uiText';
import { BOARD_SIZES, getMaxHandicap } from '../utils/boardSize';
import { useShortcutLabels } from '../hooks/useShortcutLabels';
import { SETTINGS_TAB_LABELS, searchAvailableSettings, type SettingsSearchEntry } from '../utils/settingsSearch';
import {
  SETTINGS_HELP_ZH,
  getLegacyGameEncodingsLocalized,
  getPolicyHeatmapMetricSelectOptionsLocalized,
  getTopMoveMetricSelectOptionsLocalized,
  getUiDensityOptionsLocalized,
  getUiThemeOptionsLocalized,
  localizeBoardThemeText,
  localizedRules,
  localizedRulesOf,
  tSettingsLabel,
} from '../utils/settingsLocale';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { isComposingKeyEvent } from '../utils/keyboardComposition';
import { ShortcutSettingsPanel } from './ShortcutSettingsPanel';
import {
    clearUploadedModelUrl,
    createUploadedModelUrl,
    detachUploadedModelSession,
    formatUploadedModelSize,
    getModelFileNameFromUrl,
    getUploadedModelInfo,
    isUploadedModelUrl,
    markUploadedModelSelected,
    MODEL_UPLOAD_ACCEPT,
    peekPersistedUploadedModel,
    revokeUploadedModelUrl,
    savePersistedUploadedModel,
    syncUploadedModelUrl,
    type UploadedModelInfo,
    validateModelUploadFile,
} from '../utils/modelUpload';
import {
    describeBrowserModelBudget,
    getBrowserModelBudget,
    getDeviceClass,
    MIB,
} from '../utils/browserModelBudget';
import {
    describeOfficialLoadBlock,
    fetchStrongestOfficialNetwork,
    localizeOfficialBadge,
    localizeOfficialRecommend,
    mergeOfficialNetworkCatalog,
    PRACTICAL_BROWSER_MODEL_MAX_BYTES,
    withBrowserLoadFlags,
    type OfficialNetworkCard,
} from '../utils/katagoOfficialNetworks';
import {
    confirmLoadB18OnMobile,
    prefersLightweightKataGoModel,
} from '../utils/mobileModelPolicy';
import { copyTextToClipboard } from '../utils/clipboard';
import { OBJECT_URL_UNAVAILABLE_MESSAGE, createObjectUrl, revokeObjectUrl } from '../utils/objectUrl';
import { fetchBlobWithProgress } from '../utils/downloadProgress';
import {
    getNextSettingsTabId,
    readSettingsActiveTab,
    saveSettingsActiveTab,
    type SettingsTabId,
} from '../utils/settingsTabs';
import { formatEngineBackendLabel } from '../utils/engineStatusSummary';
import { describeModelDownloadError } from '../utils/modelDownloadError';
import { DEFAULT_EVAL_THRESHOLDS } from '../utils/nodeAnalysis';
import {
    detectWebGpuAvailability,
    isKataGoBackendAvailable,
    type BrowserBackendAvailability,
} from '../utils/backendAvailability';
import { DraftNumberInput } from './DraftNumberInput';

const BUILTIN_OFFICIAL_MODELS: OfficialNetworkCard[] = [
    {
        label: 'Strong Browser (b18)',
        name: KATAGO_RECOMMENDED_MODEL_NAME,
        url: KATAGO_RECOMMENDED_MODEL_URL,
        // Desktop: browser pick. Mobile clears this in withMobileRecommendPolicy().
        recommend: 'browser',
        uploaded: KATAGO_RECOMMENDED_MODEL_UPLOADED,
        size: KATAGO_RECOMMENDED_MODEL_SIZE,
        sizeBytes: 93 * MIB,
        browserLoadable: true,
        source: 'builtin',
    },
    {
        label: 'Training.org b18',
        name: KATAGO_LEGACY_REMOTE_B18_MODEL_NAME,
        url: KATAGO_LEGACY_REMOTE_B18_MODEL_URL,
        badge: 'Manual',
        uploaded: KATAGO_LEGACY_REMOTE_B18_MODEL_UPLOADED,
        size: KATAGO_LEGACY_REMOTE_B18_MODEL_SIZE,
        sizeBytes: 96 * MIB,
        browserLoadable: true,
        source: 'builtin',
    },
    {
        label: 'Latest residual (b40)',
        name: 'kata1-zhizi-b40c768nbt-fdx6d',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-zhizi-b40c768nbt-fdx6d.bin.gz',
        badge: 'Desktop',
        uploaded: '2026-05-02',
        size: '~824 MB',
        sizeBytes: 824 * MIB,
        browserLoadable: false,
        source: 'builtin',
    },
    {
        label: 'Strong residual (b28)',
        name: 'kata1-zhizi-b28c512nbt-muonfd2',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-zhizi-b28c512nbt-muonfd2.bin.gz',
        badge: 'b28',
        uploaded: '2026-03-22',
        size: '~259 MB',
        sizeBytes: 259 * MIB,
        browserLoadable: false,
        source: 'builtin',
    },
    {
        label: 'Latest residual (b28)',
        name: 'kata1-b28c512nbt-s12763923712-d5805955894',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b28c512nbt-s12763923712-d5805955894.bin.gz',
        badge: 'Latest b28',
        uploaded: '2026-03-28',
        size: '~259 MB',
        sizeBytes: 259 * MIB,
        browserLoadable: false,
        source: 'builtin',
    },
    {
        label: 'Adam (b28)',
        name: 'kata1-b28c512nbt-adam-s11387M-d5458M',
        url: 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b28c512nbt-adam-s11387M-d5458M.bin.gz',
        badge: 'Adam',
        uploaded: '2025-10-12',
        size: '~280 MB',
        sizeBytes: 280 * MIB,
        browserLoadable: false,
        source: 'builtin',
    },
];

const MIN_ANALYSIS_VISITS = 16;
const FAST_REVIEW_VISIT_PRESETS = [16, 25, 50, 100] as const;

/**
 * The engine's own ceilings, which the worker re-applies to every request it
 * receives (`src/engine/katago/worker.ts`). These drive both the input's
 * min/max attributes and the clamp on the way in, from one place.
 *
 * They were written twice: once as `max={...}` and once, without the ceiling,
 * in `onChange`. `max` only governs the spinner, so a typed 500 in Top K was
 * stored and displayed as 500 while every search kept using 50 -- the field
 * quietly disagreed with the engine, and the number went into the analysis
 * cache key, so editing it invalidated cached searches that would have been
 * identical.
 */
const ENGINE_FIELD_RANGE = {
    katagoMaxTimeMs: { min: 25, max: ENGINE_MAX_TIME_MS },
    katagoBatchSize: { min: 1, max: 64 },
    katagoMaxChildren: { min: 4, max: 361 },
    katagoTopK: { min: 1, max: 50 },
    katagoAnalysisPvLen: { min: 0, max: 60 },
} as const;

function clampEngineField(field: keyof typeof ENGINE_FIELD_RANGE, value: number): number {
    const { min, max } = ENGINE_FIELD_RANGE[field];
    if (!Number.isFinite(value)) return min;
    return Math.max(min, Math.min(max, Math.floor(value)));
}

function clampSettingsVisits(value: number): number {
    if (!Number.isFinite(value)) return MIN_ANALYSIS_VISITS;
    return Math.max(MIN_ANALYSIS_VISITS, Math.min(ENGINE_MAX_VISITS, Math.floor(value)));
}

interface SettingsModalProps {
    onClose: () => void;
    focusModel?: boolean;
    /** 測試或外層可選覆寫語系（預設自動讀取 store.settings.appLocale） */
    appLocaleOverride?: GameSettings['appLocale'];
}

const ANALYSIS_OVERLAY_SHORTCUT_IDS = [
    'toggle-children',
    'toggle-eval',
    'toggle-hints',
    'toggle-policy',
    'cycle-policy-metric',
    'toggle-territory',
] as const;

const ADVANCED_ENGINE_SETTING_IDS = new Set([
    'settings-katago-max-time',
    'settings-katago-batch-size',
    'settings-katago-max-children',
    'settings-katago-top-moves',
    'settings-katago-wide-root-noise',
    'settings-katago-pv-len',
    'settings-katago-ownership',
    'settings-katago-reuse-tree',
    'settings-katago-randomize-symmetry',
    'settings-katago-conservative-pass',
    'settings-katago-fill-dame-before-pass',
]);

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose, focusModel = false, appLocaleOverride }) => {
    useEscapeToClose(onClose);
    const dialogRef = useInitialDialogFocus<HTMLDivElement>();
    const { settings, updateSettings, engineBackend, engineModelName, komi, handicapStoneCount } = useGameStore(
        (state) => ({
            settings: state.settings,
            updateSettings: state.updateSettings,
            engineBackend: state.engineBackend,
            engineModelName: state.engineModelName,
            komi: state.komi,
            handicapStoneCount: countRootHandicapStones(state.rootNode),
        }),
        shallow
    );
    const engineModelLabel = getEngineModelLabel(engineModelName, settings.katagoModelUrl);
    const uiLang = resolveUiLanguage(appLocaleOverride ?? settings.appLocale);
    const isZh = uiLang === 'zh-TW';
    const uiSettings = getUiText(appLocaleOverride ?? settings.appLocale).settingsModal;
    const localizedTabs: ReadonlyArray<{ id: SettingsTabId; label: string; compactLabel: string }> = [
        { id: 'general', label: uiSettings.tabs.general, compactLabel: uiSettings.tabs.generalCompact },
        { id: 'analysis', label: uiSettings.tabs.analysis, compactLabel: uiSettings.tabs.analysisCompact },
        { id: 'ai', label: uiSettings.tabs.ai, compactLabel: uiSettings.tabs.aiCompact },
        { id: 'shortcuts', label: uiSettings.tabs.shortcuts, compactLabel: uiSettings.tabs.shortcutsCompact },
    ];
    // KaTrain shows what the current AI configuration is worth in rank terms.
    const aiStrength = React.useMemo(() => estimateAiRank(settings.aiStrategy, settings), [settings]);
    const modelUploadInputRef = React.useRef<HTMLInputElement>(null);
    const humanModelUploadInputRef = React.useRef<HTMLInputElement>(null);
    const humanBlobUrlRef = React.useRef<string | null>(null);
    const [copiedUrl, setCopiedUrl] = React.useState<string | null>(null);
    const [downloadingUrl, setDownloadingUrl] = React.useState<string | null>(null);
    const [downloadProgress, setDownloadProgress] = React.useState<number | null>(null);
    const [downloadError, setDownloadError] = React.useState<string | null>(null);
    const [modelUploadError, setModelUploadError] = React.useState<string | null>(null);
    const [humanModelError, setHumanModelError] = React.useState<string | null>(null);
    const [humanModelFileName, setHumanModelFileName] = React.useState<string | null>(null);
    const [uploadedModelInfo, setUploadedModelInfo] = React.useState<UploadedModelInfo | null>(() => getUploadedModelInfo());
    const [webGpuAvailability, setWebGpuAvailability] = React.useState<BrowserBackendAvailability>(() => detectWebGpuAvailability());
    const shortcutLabels = useShortcutLabels(ANALYSIS_OVERLAY_SHORTCUT_IDS);

    const [activeTab, setActiveTab] = React.useState<SettingsTabId>(() => {
        if (focusModel) return 'ai';
        if (typeof window === 'undefined') {
            return 'general';
        }
        return readSettingsActiveTab('general');
    });
    React.useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }
        saveSettingsActiveTab(activeTab);
    }, [activeTab]);
    const [settingsQuery, setSettingsQuery] = React.useState('');
    const settingsResults = React.useMemo(
        () => searchAvailableSettings(settingsQuery, settings.aiStrategy),
        [settingsQuery, settings.aiStrategy]
    );
    const [activeSettingsResult, setActiveSettingsResult] = React.useState(-1);
    const [officialModelsOpen, setOfficialModelsOpen] = React.useState(false);
    const modelBudget = React.useMemo(() => getBrowserModelBudget(), []);
    const mobilePreferLight = React.useMemo(() => prefersLightweightKataGoModel(getDeviceClass()), []);
    const withMobileRecommendPolicy = React.useCallback(
        (models: OfficialNetworkCard[]): OfficialNetworkCard[] => {
            if (!mobilePreferLight) return models;
            return models.map((model) =>
                model.name === KATAGO_RECOMMENDED_MODEL_NAME || model.recommend === 'browser'
                    ? { ...model, recommend: undefined, badge: model.badge ?? 'Desktop' }
                    : model,
            );
        },
        [mobilePreferLight],
    );
    const [officialModels, setOfficialModels] = React.useState<OfficialNetworkCard[]>(() =>
        withMobileRecommendPolicy(withBrowserLoadFlags(BUILTIN_OFFICIAL_MODELS, modelBudget.maxBytes)),
    );
    const [advancedEngineOpen, setAdvancedEngineOpen] = React.useState(false);

    // Set by a search result, cleared once the control has been revealed. The
    // target panel only mounts when the tab changes, so the reveal has to wait
    // for that render rather than guess at a frame or two.
    const [pendingReveal, setPendingReveal] = React.useState<string | null>(focusModel ? 'settings-katago-model-url' : null);
    const revealTimerRef = React.useRef<number | null>(null);

    // The four tabs share one scroller. Left where the last tab was, a switch
    // opened the next tab mid-way (or at its foot) with no heading in view.
    // Layout effect, so the reset lands before a search result's reveal runs.
    const contentRef = React.useRef<HTMLDivElement>(null);
    React.useLayoutEffect(() => {
        if (contentRef.current) contentRef.current.scrollTop = 0;
    }, [activeTab]);

    const goToSetting = (entry: SettingsSearchEntry) => {
        if (ADVANCED_ENGINE_SETTING_IDS.has(entry.id)) {
            setAdvancedEngineOpen(true);
        }
        setActiveTab(entry.tab);
        setSettingsQuery('');
        setPendingReveal(entry.id);
    };

    React.useEffect(() => {
        if (!pendingReveal) return;
        const label = document.querySelector<HTMLElement>(`label[for="${pendingReveal}"]`);
        const control = document.getElementById(pendingReveal);
        if (!label && !control) return;
        setPendingReveal(null);

        (label ?? control)?.scrollIntoView({ block: 'center', behavior: preferredScrollBehavior() });
        // Focused, not just scrolled to, so keyboard users land on the control
        // and can change it straight away.
        const focusTarget = control?.getAttribute('role') === 'radiogroup'
            ? control.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
            : control;
        focusTarget?.focus({ preventScroll: true });
        const row = label?.closest<HTMLElement>('div') ?? control;
        if (!row) return;
        // A brief marker: in a panel this long, scrolling alone leaves it
        // unclear which row was the answer.
        row.dataset.settingsFound = 'true';
        // The timer is held in a ref rather than cleaned up by this effect:
        // clearing pendingReveal above re-runs it, and an effect cleanup would
        // cancel the timer it had just set, leaving the marker on for good.
        if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = window.setTimeout(() => {
            delete row.dataset.settingsFound;
            revealTimerRef.current = null;
        }, 1600);
    }, [pendingReveal, activeTab]);

    React.useEffect(() => () => {
        if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current);
    }, []);

    const focusSettingsTab = (tabId: SettingsTabId) => {
        window.requestAnimationFrame(() => {
            document.getElementById(`tab-${tabId}`)?.focus();
        });
    };
    const DEFAULT_SHOW_DOTS = [true, true, true, true, true, true];
    const DEFAULT_SAVE_FEEDBACK = [true, true, true, true, false, false];
    const DEFAULT_ANIM_PV_TIME = 0.5;
    const DEFAULT_ANIM_PV_MOVES = 100;
    const SMALL_MODEL_URL = publicUrl(KATAGO_SMALL_MODEL_PATH);
    const RECOMMENDED_MODEL_LOCAL_URL = publicUrl(KATAGO_RECOMMENDED_MODEL_PATH);
    const isUploadedModel = isUploadedModelUrl(settings.katagoModelUrl);
    const sectionClass = 'settings-section rounded-xl border ui-surface p-4 sm:p-5';
    const sectionTitleClass = 'text-xs font-semibold ui-text-muted tracking-[0.12em] uppercase';
    const rowClass = 'settings-row flex items-center justify-between gap-4 min-h-11';
    const labelClass = 'text-[var(--ui-text)] text-sm sm:text-base';
    const inputClass =
        'w-full ui-input rounded-lg px-3 py-2 border focus:border-[var(--ui-accent)] outline-none text-sm font-mono';
    const selectClass =
        'w-full ui-input rounded-lg px-3 py-2 border focus:border-[var(--ui-accent)] outline-none text-sm';
    const subtextClass = 'text-xs ui-text-faint leading-relaxed';
    const pillButtonClass =
        'px-3 py-2 rounded-lg ui-surface-2 text-xs font-mono text-[var(--ui-text)] border transition-colors hover:brightness-110';
    const modelCardClass =
        'w-full text-left rounded-lg border px-3.5 py-3 bg-[var(--ui-surface)] border-[var(--ui-border)] text-[var(--ui-text)]';
    const modelBadgeClass =
        'text-[0.6875rem] sm:text-xs font-medium tracking-wide px-1.5 py-0.5 rounded bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border border-[var(--ui-border)]';
    const modelRecommendBadgeClass =
        'text-[0.6875rem] sm:text-xs font-semibold tracking-wide px-1.5 py-0.5 rounded border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]';
    const modelActionClass =
        'inline-flex min-h-9 items-center px-2.5 py-1.5 text-sm rounded bg-[var(--ui-surface-2)] border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)] hover:text-[var(--ui-text)]';
    const modelPrimaryActionClass =
        'inline-flex min-h-9 items-center px-2.5 py-1.5 text-sm rounded ui-accent-soft border not-disabled:hover:brightness-110 disabled:opacity-60';
    const backendCardClass = (active: boolean, available: boolean) => [
        'min-h-20 rounded-lg border px-3 py-3 text-left transition-colors',
        'flex items-start gap-3',
        !available
            ? 'cursor-not-allowed border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-faint)] opacity-70'
            : active
            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]'
            : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
    ].join(' ');

    const UI_THEME_OPTIONS = getUiThemeOptionsLocalized(uiLang);
    const UI_DENSITY_OPTIONS = getUiDensityOptionsLocalized(uiLang);
    const LEGACY_GAME_ENCODING_OPTIONS = getLegacyGameEncodingsLocalized(uiLang);
    const TOP_MOVE_METRIC_OPTIONS = getTopMoveMetricSelectOptionsLocalized(uiLang);
    const POLICY_HEATMAP_OPTIONS = getPolicyHeatmapMetricSelectOptionsLocalized(uiLang);
    const uiThemeMeta = UI_THEME_OPTIONS.find((theme) => theme.value === settings.uiTheme);
    const uiDensityMeta = UI_DENSITY_OPTIONS.find((density) => density.value === settings.uiDensity);
    const appLocaleMeta = APP_LOCALE_OPTIONS.find((locale) => locale.value === settings.appLocale);
    const backendOptions: Array<{
        value: GameSettings['katagoBackend'];
        label: string;
        badge?: string;
        description: string;
        unavailableDescription?: string;
        icon: React.ReactNode;
    }> = [
        {
            value: 'webgpu',
            label: 'WebGPU',
            badge: isZh ? '推薦' : 'Recommended',
            description: isZh ? '高速 GPU 加速' : 'Fast GPU path',
            unavailableDescription: isZh ? '此瀏覽器不支援' : 'Not available in this browser',
            icon: <FaBolt aria-hidden="true" />,
        },
        { value: 'wasm', label: 'WASM', description: isZh ? '穩定 CPU 運算' : 'Reliable CPU path', icon: <FaGlobe aria-hidden="true" /> },
        { value: 'cpu', label: 'CPU', description: isZh ? '相容模式' : 'Compatibility path', icon: <FaMicrochip aria-hidden="true" /> },
    ];
    const activeBackendLabel = formatEngineBackendLabel(engineBackend ?? settings.katagoBackend);
    const requestedBackendLabel = formatEngineBackendLabel(settings.katagoBackend);
    const isBackendFallback = !!engineBackend && engineBackend !== settings.katagoBackend;
    const focusBackendOption = (value: GameSettings['katagoBackend']) => {
        window.setTimeout(() => {
            document.querySelector<HTMLElement>(`[data-katago-backend-option="${value}"]`)?.focus();
        }, 0);
    };
    const handleBackendOptionKeyDown = (
        event: React.KeyboardEvent<HTMLButtonElement>,
        value: GameSettings['katagoBackend']
    ) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (isKataGoBackendAvailable(value, webGpuAvailability)) {
                updateSettings({ katagoBackend: value });
            }
            return;
        }

        const direction =
            event.key === 'ArrowRight' || event.key === 'ArrowDown'
                ? 1
                : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                    ? -1
                    : 0;
        if (!direction) return;

        event.preventDefault();
        const currentIndex = backendOptions.findIndex((option) => option.value === value);
        let nextOption = backendOptions[(currentIndex + direction + backendOptions.length) % backendOptions.length];
        for (let i = 0; nextOption && i < backendOptions.length; i++) {
            if (isKataGoBackendAvailable(nextOption.value, webGpuAvailability)) break;
            nextOption = backendOptions[(backendOptions.indexOf(nextOption) + direction + backendOptions.length) % backendOptions.length];
        }
        if (!nextOption) return;
        updateSettings({ katagoBackend: nextOption.value });
        focusBackendOption(nextOption.value);
    };
    const maxHandicap = getMaxHandicap(settings.defaultBoardSize);
    const boardThemeChoices = React.useMemo(
        () => BOARD_THEME_OPTIONS.map((theme) => {
            const config = getBoardTheme(theme.value);
            const localized = localizeBoardThemeText(theme.value, theme.label, config.description ?? '', uiLang);
            return {
                ...theme,
                label: localized.name,
                config: { ...config, description: localized.description },
            };
        }),
        [uiLang],
    );
    const focusBoardThemeChoice = (value: GameSettings['boardTheme']) => {
        window.requestAnimationFrame(() => {
            document.querySelector<HTMLElement>(`[data-board-theme-choice="${value}"]`)?.focus();
        });
    };
    const handleBoardThemeChoiceKeyDown = (
        event: React.KeyboardEvent<HTMLButtonElement>,
        value: GameSettings['boardTheme']
    ) => {
        const currentIndex = boardThemeChoices.findIndex((theme) => theme.value === value);
        let nextIndex = currentIndex;
        if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = boardThemeChoices.length - 1;
        else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            nextIndex = (currentIndex + 1) % boardThemeChoices.length;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            nextIndex = (currentIndex - 1 + boardThemeChoices.length) % boardThemeChoices.length;
        } else {
            return;
        }

        event.preventDefault();
        const nextTheme = boardThemeChoices[nextIndex];
        if (!nextTheme) return;
        updateSettings({ boardTheme: nextTheme.value });
        focusBoardThemeChoice(nextTheme.value);
    };

    React.useEffect(() => {
        syncUploadedModelUrl(settings.katagoModelUrl);
    }, [settings.katagoModelUrl]);

    React.useEffect(() => {
        setWebGpuAvailability(detectWebGpuAvailability());
    }, []);

    React.useEffect(() => {
        let cancelled = false;
        void fetchStrongestOfficialNetwork(modelBudget.maxBytes).then((strongest) => {
            if (cancelled || !strongest) return;
            setOfficialModels(
                withMobileRecommendPolicy(
                    withBrowserLoadFlags(
                        mergeOfficialNetworkCatalog(BUILTIN_OFFICIAL_MODELS, strongest),
                        modelBudget.maxBytes,
                    ),
                ),
            );
        });
        return () => {
            cancelled = true;
        };
    }, [modelBudget.maxBytes, withMobileRecommendPolicy]);

    React.useEffect(() => {
        setUploadedModelInfo(isUploadedModel ? getUploadedModelInfo() : null);
    }, [isUploadedModel, settings.katagoModelUrl]);

    const uploadedModelSavedLabel = uploadedModelInfo?.updatedAt
        ? new Date(uploadedModelInfo.updatedAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
        : null;

    const handleModelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setModelUploadError(null);
        const error = validateModelUploadFile(file, modelBudget.maxBytes);
        if (error) {
            setModelUploadError(error);
            event.target.value = '';
            return;
        }
        try {
            updateSettings({ katagoModelUrl: createUploadedModelUrl(file, settings.katagoModelUrl) });
            const persisted = await savePersistedUploadedModel(file);
            setUploadedModelInfo(getUploadedModelInfo());
            if (!persisted) {
                setModelUploadError(
                    isZh
                        ? '已載入本次工作階段，但瀏覽器本機儲存無法保留此權重（重新整理後需再選一次）。'
                        : 'Loaded for this session, but browser storage could not keep this file for reload.',
                );
            }
        } catch (uploadError) {
            setModelUploadError(uploadError instanceof Error ? uploadError.message : 'Could not load this model file.');
        }
        event.target.value = '';
    };

    const selectBundledModel = (url: string) => {
        setModelUploadError(null);
        setDownloadError(null);
        if (isUploadedModelUrl(settings.katagoModelUrl)) {
            detachUploadedModelSession();
        }
        updateSettings({ katagoModelUrl: url });
    };

    const trySelectRecommendedB18 = (): boolean => {
        if (!confirmLoadB18OnMobile(isZh ? 'zh-TW' : 'en')) {
            setDownloadError(
                isZh
                    ? '已取消載入強力 b18。此手機建議使用輕量測試模型以避免閃退。'
                    : 'Cancelled Strong b18. This phone should use the lightweight test model to avoid crashes.',
            );
            return false;
        }
        return true;
    };

    const handleHumanModelUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        const problem = validateModelUploadFile(file);
        if (problem) {
            setHumanModelError(problem);
            return;
        }
        setHumanModelError(null);
        // Session-only: the blob URL dies with the page, and the stored setting is
        // reset on load so a dead URL never comes back.
        //
        // Through objectUrl.ts rather than the bare global, which every other
        // caller in the app already uses: `URL.createObjectURL` can be missing
        // or throw, and the two calls here were the only ones left reaching past
        // the guard. A throw inside an upload handler takes the whole Settings
        // dialog to the error boundary; a reported problem loses the upload.
        // New one first: revoking up front would leave the ref and the stored
        // setting pointing at a dead URL if this one could not be made.
        const url = createObjectUrl(file);
        if (!url) {
            setHumanModelError(OBJECT_URL_UNAVAILABLE_MESSAGE);
            return;
        }
        revokeObjectUrl(humanBlobUrlRef.current);
        humanBlobUrlRef.current = url;
        setHumanModelFileName(file.name);
        updateSettings({ humanSlModelUrl: url });
    };

    const handleCopyUrl = async (url: string) => {
        const onCopied = () => {
            setCopiedUrl(url);
            window.setTimeout(() => {
                setCopiedUrl((current) => (current === url ? null : current));
            }, 2000);
        };

        if (await copyTextToClipboard(url)) {
            onCopied();
        }
    };

    const handleClearHumanUpload = () => {
        revokeObjectUrl(humanBlobUrlRef.current);
        humanBlobUrlRef.current = null;
        setHumanModelFileName(null);
        setHumanModelError(null);
        updateSettings({ humanSlModelUrl: KATAGO_HUMAN_MODEL_URL });
    };

    const handleClearUpload = () => {
        if (!isUploadedModel) return;
        setModelUploadError(null);
        setUploadedModelInfo(null);
        updateSettings({ katagoModelUrl: clearUploadedModelUrl(SMALL_MODEL_URL) });
    };

    const resolveOfficialModelFetchUrl = (model: OfficialNetworkCard): string => {
        // Prefer same-origin bundled b18 so iPhone / COEP can actually fetch it.
        if (model.name === KATAGO_RECOMMENDED_MODEL_NAME) return RECOMMENDED_MODEL_LOCAL_URL;
        return model.url;
    };

    const practicalLoadMaxBytes = Math.min(modelBudget.maxBytes, PRACTICAL_BROWSER_MODEL_MAX_BYTES);
    const practicalLoadMaxLabel = `${Math.round(practicalLoadMaxBytes / MIB)} MB`;

    const handleDownloadAndLoad = async (model: OfficialNetworkCard) => {
        if (downloadingUrl) return;
        setDownloadError(null);
        setDownloadProgress(null);

        const blocked = describeOfficialLoadBlock(model, practicalLoadMaxLabel, isZh ? 'zh-TW' : 'en');
        if (blocked) {
            setDownloadError(blocked);
            return;
        }
        if (model.name === KATAGO_RECOMMENDED_MODEL_NAME && !trySelectRecommendedB18()) return;

        const url = resolveOfficialModelFetchUrl(model);
        setDownloadingUrl(model.url);
        try {
            revokeUploadedModelUrl();
            const blob = await fetchBlobWithProgress(url, ({ percent }) => setDownloadProgress(percent));
            const downloadedFile = new File([blob], getModelFileNameFromUrl(model.url), { type: blob.type });
            const sizeError = validateModelUploadFile(downloadedFile, practicalLoadMaxBytes);
            if (sizeError) {
                setDownloadError(sizeError);
                return;
            }
            updateSettings({ katagoModelUrl: createUploadedModelUrl(downloadedFile, settings.katagoModelUrl) });
            const persisted = await savePersistedUploadedModel(downloadedFile);
            setUploadedModelInfo(getUploadedModelInfo());
            if (!persisted) {
                setDownloadError(
                    isZh
                        ? '已載入本次工作階段，但瀏覽器本機儲存無法保留此權重。'
                        : 'Loaded for this session, but browser storage could not keep this download.',
                );
            }
        } catch (error) {
            setDownloadError(describeModelDownloadError(error, isZh ? 'zh-TW' : 'en'));
        } finally {
            setDownloadingUrl(null);
            setDownloadProgress(null);
        }
    };

    /**
     * Strong b18 must be same-origin (or a previously saved browser blob).
     * Remote CDN URLs only fail with Failed to fetch (CORS / COEP).
     */
    const selectRecommendedB18Model = async () => {
        setDownloadError(null);
        setModelUploadError(null);
        if (!trySelectRecommendedB18()) return;
        try {
            const probe = await fetch(RECOMMENDED_MODEL_LOCAL_URL, { method: 'HEAD' });
            if (probe.ok) {
                selectBundledModel(RECOMMENDED_MODEL_LOCAL_URL);
                return;
            }
        } catch {
            // Fall through: try IndexedDB, then file picker.
        }

        // IndexedDB may still hold a previous pick even after switching to small/b18
        // (selected flag was cleared so reload would not override that choice).
        const peeked = await peekPersistedUploadedModel();
        if (peeked?.blob) {
            try {
                const file = new File([peeked.blob], peeked.name || 'local-weights.bin.gz', {
                    type: peeked.type || 'application/octet-stream',
                });
                const url = createUploadedModelUrl(file, settings.katagoModelUrl);
                await savePersistedUploadedModel(file);
                markUploadedModelSelected();
                updateSettings({ katagoModelUrl: url });
                setUploadedModelInfo(getUploadedModelInfo());
                setDownloadError(
                    isZh
                        ? `本機尚未內建強力 b18，已改用先前儲存在此瀏覽器的「${peeked.name}」。`
                        : `Bundled Strong b18 is missing; restored "${peeked.name}" from this browser's storage.`,
                );
                return;
            } catch {
                // Fall through to the file picker.
            }
        }

        setOfficialModelsOpen(true);
        setDownloadError(
            isZh
                ? `本機尚未準備強力 b18（${KATAGO_RECOMMENDED_MODEL_SIZE}）。請先「下載」權重，再按「選擇本機權重檔」載入（僅存於此瀏覽器的 IndexedDB，不會上傳到伺服器）。遠端網址因 CORS 無法直接分析。`
                : `Strong b18 (${KATAGO_RECOMMENDED_MODEL_SIZE}) is not available locally. Download the weights, then use "Choose local weights" (stored in this browser's IndexedDB only — not uploaded to a server). Remote URLs cannot be fetched for analysis (CORS).`,
        );
        setPendingReveal('settings-katago-model-url');
        window.setTimeout(() => modelUploadInputRef.current?.click(), 0);
    };

    const isSmallModelSelected =
        settings.katagoModelUrl === SMALL_MODEL_URL ||
        settings.katagoModelUrl.endsWith(`/${KATAGO_SMALL_MODEL_PATH}`) ||
        settings.katagoModelUrl.endsWith(KATAGO_SMALL_MODEL_PATH);
    const isRecommendedModelSelected =
        settings.katagoModelUrl === RECOMMENDED_MODEL_LOCAL_URL ||
        settings.katagoModelUrl.endsWith(`/${KATAGO_RECOMMENDED_MODEL_PATH}`) ||
        settings.katagoModelUrl.endsWith(KATAGO_RECOMMENDED_MODEL_PATH);
    const modelPillClass = (active: boolean) =>
        [
            pillButtonClass,
            active
                ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] ring-1 ring-[var(--ui-accent)]'
                : '',
        ]
            .filter(Boolean)
            .join(' ');
    const modelBudgetLabel = describeBrowserModelBudget(modelBudget, isZh ? 'zh-TW' : 'en');

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-6 mobile-safe-inset mobile-safe-area-bottom">
            <div
                ref={dialogRef}
                tabIndex={-1}
                className="settings-modal w-full max-w-[960px] h-[92dvh] sm:h-auto sm:max-h-[92dvh] ui-panel rounded-xl sm:rounded-2xl shadow-xl border overflow-hidden flex flex-col"
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-title"
            >
                <div className="settings-modal-header sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-4 border-b ui-bar backdrop-blur">
                    <h2 id="settings-title" className="text-lg sm:text-xl font-semibold text-[var(--ui-text)]">{uiSettings.title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
                        aria-label={uiSettings.closeSettings}
                    >
                        <FaTimes />
                    </button>
                </div>
                <div className="settings-modal-body min-h-0 px-4 sm:px-6 py-5 flex flex-col flex-1 overflow-hidden">
                    {/* Search. Four tabs and 80-odd controls is more than anyone
                        should have to hunt through by eye; typing a word jumps
                        straight to the control, switching tabs on the way. */}
                    <div className="settings-search relative mb-4">
                        <input
                            type="search"
                            role="combobox"
                            id="settings-search-input"
                            className="settings-search-input w-full rounded-lg border px-3 py-2 text-sm"
                            placeholder={uiSettings.searchPlaceholder}
                            aria-label={uiSettings.searchPlaceholder}
                            aria-autocomplete="list"
                            aria-controls={settingsQuery.trim() ? 'settings-search-results' : undefined}
                            aria-expanded={settingsQuery.trim() !== ''}
                            aria-activedescendant={activeSettingsResult >= 0 ? `settings-search-result-${activeSettingsResult}` : undefined}
                            autoComplete="off"
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            value={settingsQuery}
                            maxLength={MAX_SEARCH_QUERY_LENGTH}
                            onChange={(e) => {
                                setSettingsQuery(e.target.value);
                                setActiveSettingsResult(-1);
                            }}
                            onKeyDown={(e) => {
                                if (isComposingKeyEvent(e.nativeEvent)) return;
                                if (e.key === 'Escape' && settingsQuery) {
                                    // Clear the query first; a second Escape closes the modal.
                                    e.stopPropagation();
                                    setSettingsQuery('');
                                    setActiveSettingsResult(-1);
                                } else if (e.key === 'ArrowDown' && settingsResults.length > 0) {
                                    e.preventDefault();
                                    setActiveSettingsResult((current) => (current + 1) % settingsResults.length);
                                } else if (e.key === 'ArrowUp' && settingsResults.length > 0) {
                                    e.preventDefault();
                                    setActiveSettingsResult((current) => current <= 0 ? settingsResults.length - 1 : current - 1);
                                } else if (e.key === 'Enter' && settingsResults[activeSettingsResult >= 0 ? activeSettingsResult : 0]) {
                                    e.preventDefault();
                                    goToSetting(settingsResults[activeSettingsResult >= 0 ? activeSettingsResult : 0]);
                                }
                            }}
                        />
                        {settingsQuery.trim() !== '' && (
                            <ul id="settings-search-results" className="settings-search-results" role="listbox" aria-label={isZh ? '搜尋結果' : 'Search results'}>
                                {settingsResults.length === 0 ? (
                                    <li className="settings-search-empty wrap-anywhere" data-search-empty="true">{uiSettings.searchEmpty(settingsQuery.trim())}</li>
                                ) : (
                                    settingsResults.map((entry, index) => (
                                        <li key={entry.id}>
                                            <button
                                                id={`settings-search-result-${index}`}
                                                type="button"
                                                role="option"
                                                aria-selected={index === activeSettingsResult}
                                                className="settings-search-result"
                                                onPointerMove={(event) => {
                                                    if (event.pointerType !== 'touch') setActiveSettingsResult(index);
                                                }}
                                                onClick={() => goToSetting(entry)}
                                            >
                                                <span className="settings-search-result-label">{tSettingsLabel(entry.label, uiLang)}</span>
                                                <span className="settings-search-result-tab">
                                                    {isZh
                                                        ? ({ general: '一般', analysis: '分析', ai: 'AI', shortcuts: '快捷鍵' } as const)[entry.tab]
                                                        : SETTINGS_TAB_LABELS[entry.tab]}
                                                </span>
                                            </button>
                                        </li>
                                    ))
                                )}
                            </ul>
                        )}
                    </div>

                    {/* Tab Navigation */}
                    <div className="settings-tabs flex w-full min-w-0 border-b mb-5"
                        role="tablist"
                        aria-orientation="horizontal"
                    >
                        {localizedTabs.map((tab) => {
                            const isActive = activeTab === tab.id;
                            return (
                                <button type="button"
                                    key={tab.id}
                                    id={`tab-${tab.id}`}
                                    role="tab"
                                    aria-label={tab.label}
                                    aria-selected={isActive}
                                    // Only the selected tab's panel is rendered, so pointing at
                                    // the others names an element that is not there.
                                    aria-controls={isActive ? `panel-${tab.id}` : undefined}
                                    tabIndex={isActive ? 0 : -1}
                                    onClick={() => setActiveTab(tab.id)}
                                    onKeyDown={(e) => {
                                        const nextTabId = getNextSettingsTabId(tab.id, e.key);
                                        if (!nextTabId) return;
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setActiveTab(nextTabId);
                                        focusSettingsTab(nextTabId);
                                    }}
                                    className={`settings-tab min-w-0 flex-1 whitespace-nowrap px-2 py-2 text-sm font-medium transition-colors sm:px-4 ${
                                        isActive
                                            ? 'settings-tab-active border-b-2'
                                            : ''
                                    }`}
                                >
                                    <span className="settings-tab-label-full" aria-hidden="true">{tab.label}</span>
                                    <span className="settings-tab-label-compact" aria-hidden="true">{tab.compactLabel}</span>
                                </button>
                            );
                        })}
                    </div>  
                
                    {/* Tab Content */}  
                    <div ref={contentRef} className="settings-modal-content min-h-0 flex-1 overflow-y-auto space-y-6">
                        {activeTab === 'general' && (  
                            <div
                                id="panel-general"
                                role="tabpanel"
                                aria-labelledby="tab-general"
                                tabIndex={0}
                            >  
                                {/* Appearance Section */}
                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{uiSettings.sections.appearance}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-coordinates" className={labelClass}>{uiSettings.labels.showCoordinates}</label>
                                            <input
                                                id="settings-show-coordinates"
                                                type="checkbox"
                                                checked={settings.showCoordinates}
                                                onChange={(e) => updateSettings({ showCoordinates: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-next-move-preview" className={labelClass}>{uiSettings.labels.nextMovePreview}</label>
                                            <input
                                                id="settings-next-move-preview"
                                                type="checkbox"
                                                checked={settings.showNextMovePreview}
                                                onChange={(e) => updateSettings({ showNextMovePreview: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-move-numbers" className={labelClass}>{uiSettings.labels.showMoveNumbers}</label>
                                            <input
                                                id="settings-show-move-numbers"
                                                type="checkbox"
                                                checked={settings.showMoveNumbers}
                                                onChange={(e) => updateSettings({ showMoveNumbers: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-show-board-controls" className={labelClass}>{uiSettings.labels.showBoardControls}</label>
                                            <input
                                                id="settings-show-board-controls"
                                                type="checkbox"
                                                checked={settings.showBoardControls}
                                                onChange={(e) => updateSettings({ showBoardControls: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-fuzzy-stone-placement" className={labelClass}>{uiSettings.labels.fuzzyStonePlacement}</label>
                                                <p className={subtextClass}>{uiSettings.labels.fuzzyStoneDesc}</p>
                                            </div>
                                            <input
                                                id="settings-fuzzy-stone-placement"
                                                type="checkbox"
                                                checked={settings.fuzzyStonePlacement}
                                                onChange={(e) => updateSettings({ fuzzyStonePlacement: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-3">
                                                <div id="settings-board-theme-label" className="ui-text-muted">{uiSettings.labels.boardTheme}</div>
                                            </div>
                                            <div
                                                id="settings-board-theme"
                                                className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                                                role="radiogroup"
                                                aria-labelledby="settings-board-theme-label"
                                                data-settings-search-id="settings-board-theme"
                                                data-board-theme-picker="true"
                                            >
                                                {boardThemeChoices.map((theme) => {
                                                    const selected = settings.boardTheme === theme.value;
                                                    const lineColor = theme.config.board.foregroundColor ?? '#000000';
                                                    const texture = theme.config.board.texture;
                                                    // Lines over the texture, as the board draws them, and the
                                                    // texture covering the swatch: stretched to 100% 100%, a
                                                    // square SVG board (Hikaru) kept its aspect ratio and sat as
                                                    // a pale square in the middle, while Bamboo's hid its lines.
                                                    const backgroundImage = [
                                                        `linear-gradient(${lineColor} 1px, transparent 1px)`,
                                                        `linear-gradient(90deg, ${lineColor} 1px, transparent 1px)`,
                                                        texture ? `url("${texture}")` : null,
                                                    ].filter(Boolean).join(', ');
                                                    const backgroundSize = `20% 20%, 20% 20%${texture ? ', cover' : ''}`;
                                                    const stoneStyle = (player: 'black' | 'white'): React.CSSProperties => {
                                                        const stone = theme.config.stones[player];
                                                        return {
                                                            backgroundColor: stone.backgroundColor,
                                                            backgroundImage: stone.image ? `url("${stone.image}")` : undefined,
                                                            backgroundPosition: 'center',
                                                            backgroundRepeat: 'no-repeat',
                                                            backgroundSize: 'cover',
                                                            border: stone.borderWidth && stone.borderColor ? `${stone.borderWidth} solid ${stone.borderColor}` : undefined,
                                                            boxShadow: stone.shadowColor && stone.shadowColor !== 'transparent'
                                                                ? `${stone.shadowOffsetX ?? '0'} ${stone.shadowOffsetY ?? '0'} ${stone.shadowBlur ?? '0'} ${stone.shadowColor}`
                                                                : undefined,
                                                        };
                                                    };

                                                    return (
                                                        <button
                                                            key={theme.value}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={selected}
                                                            tabIndex={selected ? 0 : -1}
                                                            aria-label={isZh ? `棋盤主題：${theme.label}` : `Board theme ${theme.label}`}
                                                            data-board-theme-choice={theme.value}
                                                            onClick={() => updateSettings({ boardTheme: theme.value })}
                                                            onKeyDown={(event) => handleBoardThemeChoiceKeyDown(event, theme.value)}
                                                            className={[
                                                                'group flex flex-col justify-start rounded-lg border p-2 text-left transition-colors',
                                                                selected
                                                                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]'
                                                                    : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]',
                                                            ].join(' ')}
                                                        >
                                                            <span
                                                                className="relative mb-2 block h-16 overflow-hidden rounded-md border"
                                                                style={{
                                                                    backgroundColor: theme.config.board.backgroundColor,
                                                                    backgroundImage,
                                                                    backgroundSize,
                                                                    borderColor: theme.config.board.borderColor ?? lineColor,
                                                                }}
                                                                aria-hidden="true"
                                                            >
                                                                <span className="absolute left-[21%] top-[26%] h-4 w-4 rounded-full" style={stoneStyle('black')} />
                                                                <span className="absolute left-[55%] top-[42%] h-4 w-4 rounded-full" style={stoneStyle('white')} />
                                                                <span className="absolute left-[35%] top-[62%] h-4 w-4 rounded-full" style={stoneStyle('black')} />
                                                            </span>
                                                            <span className="flex min-w-0 items-center justify-between gap-2">
                                                                <span className="truncate text-xs font-semibold">{theme.label}</span>
                                                                {/* One of a set, not a switch: "On" read as a toggle state and
                                                                    set 10px mono capital O next to a lowercase n. The engine
                                                                    cards below already mark their choice with this chip. */}
                                                                {selected ? (
                                                                    <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--ui-accent)] text-[0.5rem] text-[var(--ui-accent-contrast)]">
                                                                        <FaCheck aria-hidden="true" />
                                                                    </span>
                                                                ) : null}
                                                            </span>
                                                            {theme.config.description ? (
                                                                <span
                                                                    // A single clipped line is the one thing this caption cannot
                                                                    // be: at phone width the cards are 127px wide, so up to 109px
                                                                    // of a description was cut, and the hover title carrying the
                                                                    // rest is unreachable on touch. Let it wrap — the longest one
                                                                    // we ship takes three lines there and one on desktop.
                                                                    className="mt-1 block text-[0.625rem] leading-tight ui-text-faint"
                                                                    title={theme.config.description}
                                                                >
                                                                    {theme.config.description}
                                                                </span>
                                                            ) : null}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-2">
                                                <label htmlFor="settings-default-board-size" className="ui-text-muted block">{uiSettings.labels.defaultBoardSize}</label>
                                                <select
                                                    id="settings-default-board-size"
                                                    value={settings.defaultBoardSize}
                                                    onChange={(e) => {
                                                        const nextSize = Number(e.target.value) as GameSettings['defaultBoardSize'];
                                                        const nextMax = getMaxHandicap(nextSize);
                                                        updateSettings({
                                                            defaultBoardSize: nextSize,
                                                            defaultHandicap: Math.min(settings.defaultHandicap, nextMax),
                                                        });
                                                    }}
                                                    className={selectClass}
                                                >
                                                    {BOARD_SIZES.map((size) => (
                                                        <option key={size} value={size}>{size}×{size}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <label htmlFor="settings-default-handicap" className="ui-text-muted block">{uiSettings.labels.defaultHandicap}</label>
                                                <DraftNumberInput
                                                    id="settings-default-handicap"
                                                    min={0}
                                                    max={maxHandicap}
                                                    step={1}
                                                    value={settings.defaultHandicap}
                                                    onChange={(e) => {
                                                        const next = Number.parseInt(e.target.value || '0', 10);
                                                        updateSettings({
                                                            defaultHandicap: Math.max(0, Math.min(Number.isFinite(next) ? next : 0, maxHandicap)),
                                                        });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>
                                        <p className={subtextClass}>{uiSettings.labels.newGameDefaultsDesc}</p>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-app-locale" className="ui-text-muted block">{uiSettings.labels.appLocale}</label>
                                            <select
                                                id="settings-app-locale"
                                                value={settings.appLocale}
                                                onChange={(e) => updateSettings({ appLocale: e.target.value as GameSettings['appLocale'] })}
                                                className={selectClass}
                                                data-settings-locale="true"
                                            >
                                                {APP_LOCALE_OPTIONS.map((locale) => (
                                                    <option key={locale.value} value={locale.value} lang={locale.htmlLang}>
                                                        {/* Same guard as LanguageSwitcher: the native name only adds
                                                            information when it differs, else this reads "English (English)". */}
                                                        {locale.label}
                                                        {locale.label === locale.nativeLabel ? '' : ` (${locale.nativeLabel})`}
                                                    </option>
                                                ))}
                                            </select>
                                            {appLocaleMeta ? (
                                                <p className={subtextClass}>{uiSettings.labels.appLocaleDesc}</p>
                                            ) : null}
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-ui-theme" className="ui-text-muted block">{uiSettings.labels.uiTheme}</label>
                                            <select
                                                id="settings-ui-theme"
                                                value={settings.uiTheme}
                                                onChange={(e) => updateSettings({ uiTheme: e.target.value as GameSettings['uiTheme'] })}
                                                className={selectClass}
                                            >
                                                {UI_THEME_OPTIONS.map((theme) => (
                                                    <option key={theme.value} value={theme.value}>
                                                        {theme.label}
                                                    </option>
                                                ))}
                                            </select>
                                            {uiThemeMeta ? <p className={subtextClass}>{uiThemeMeta.description}</p> : null}
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-ui-density" className="ui-text-muted block">{uiSettings.labels.uiDensity}</label>
                                            <select
                                                id="settings-ui-density"
                                                value={settings.uiDensity}
                                                onChange={(e) => updateSettings({ uiDensity: e.target.value as GameSettings['uiDensity'] })}
                                                className={selectClass}
                                            >
                                                {UI_DENSITY_OPTIONS.map((density) => (
                                                    <option key={density.value} value={density.value}>
                                                        {density.label}
                                                    </option>
                                                ))}
                                            </select>
                                            {uiDensityMeta ? <p className={subtextClass}>{uiDensityMeta.description}</p> : null}
                                        </div>
                                    </div>  
                                </div>

                                {/* Timer Section */}  
                                <div className={sectionClass}>  
                                    <div className="flex items-center justify-between">  
                                        <h3 className={sectionTitleClass}>{uiSettings.sections.timer}</h3>  
                                    </div>  
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-sound-enabled" className={labelClass}>{uiSettings.labels.soundEffects}</label>
                                            <input
                                                id="settings-sound-enabled"
                                                type="checkbox"
                                                checked={settings.soundEnabled}
                                                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-timer-sound" className={labelClass}>{tSettingsLabel('Timer Sound', uiLang)}</label>
                                            <input
                                                id="settings-timer-sound"
                                                type="checkbox"
                                                checked={settings.timerSound}
                                                onChange={(e) => updateSettings({ timerSound: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-main-time" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Main Time (min)', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-main-time"
                                                    min={0}
                                                    step={1}
                                                    value={settings.timerMainTimeMinutes}
                                                    onChange={(e) => updateSettings({ timerMainTimeMinutes: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-byo-length" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Byo Length (sec)', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-byo-length"
                                                    min={1}
                                                    step={1}
                                                    value={settings.timerByoLengthSeconds}
                                                    onChange={(e) => updateSettings({ timerByoLengthSeconds: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-byo-periods" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Byo Periods', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-byo-periods"
                                                    min={1}
                                                    step={1}
                                                    value={settings.timerByoPeriods}
                                                    onChange={(e) => updateSettings({ timerByoPeriods: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-minimal-use" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Minimal Use (sec)', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-minimal-use"
                                                    min={0}
                                                    step={1}
                                                    value={settings.timerMinimalUseSeconds}
                                                    onChange={(e) => updateSettings({ timerMinimalUseSeconds: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                        </div>

                                        <p className={subtextClass}>
                                            {isZh
                                                ? SETTINGS_HELP_ZH.timerClock
                                                : 'KaTrain-style clock (main time, then byo-yomi periods). Timer runs only in Play mode and only for human turns.'}
                                        </p>
                                    </div>
                                </div>  

                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{tSettingsLabel('Input', uiLang)}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-gamepad-navigation" className={labelClass}>{tSettingsLabel('Gamepad Navigation', uiLang)}</label>
                                                <p className={subtextClass}>
                                                    {isZh ? SETTINGS_HELP_ZH.gamepad : 'Controller input for review navigation.'}
                                                </p>
                                            </div>
                                            <input
                                                id="settings-gamepad-navigation"
                                                type="checkbox"
                                                checked={settings.gamepadNavigation}
                                                onChange={(e) => updateSettings({ gamepadNavigation: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-touch-haptics" className={labelClass}>{tSettingsLabel('Touch Haptics', uiLang)}</label>
                                                <p className={subtextClass}>
                                                    {isZh ? SETTINGS_HELP_ZH.haptics : 'Short vibration on confirmed touch moves and swipe navigation.'}
                                                </p>
                                            </div>
                                            <input
                                                id="settings-touch-haptics"
                                                type="checkbox"
                                                checked={settings.hapticFeedback}
                                                onChange={(e) => updateSettings({ hapticFeedback: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <div className={rowClass}>
                                            <div>
                                                <label htmlFor="settings-touch-move-confirm" className={labelClass}>
                                                    {isZh ? '手機落子二次確認（防誤觸）' : 'Confirm Touch Moves'}
                                                </label>
                                                <p className={subtextClass}>
                                                    {isZh
                                                        ? '開啟時需點擊兩次同一位置才正式落子；關閉後點一下即直接落子。'
                                                        : 'Require tapping the same intersection twice to place a stone on touch devices.'}
                                                </p>
                                            </div>
                                            <input
                                                id="settings-touch-move-confirm"
                                                type="checkbox"
                                                checked={settings.touchMoveConfirm}
                                                onChange={(e) => updateSettings({ touchMoveConfirm: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Rules Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{isZh ? '規則與載入' : 'Rules'}</h3>  
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-load-sgf-rewind" className={labelClass}>{tSettingsLabel('Load SGF Rewind', uiLang)}</label>
                                            <input
                                                id="settings-load-sgf-rewind"
                                                type="checkbox"
                                                checked={settings.loadSgfRewind}
                                                onChange={(e) => updateSettings({ loadSgfRewind: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-load-sgf-fast-analysis" className={labelClass}>{tSettingsLabel('Load SGF Fast Analysis', uiLang)}</label>
                                            <input
                                                id="settings-load-sgf-fast-analysis"
                                                type="checkbox"
                                                checked={settings.loadSgfFastAnalysis}
                                                onChange={(e) => updateSettings({ loadSgfFastAnalysis: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh
                                                ? SETTINGS_HELP_ZH.loadFastAnalysis
                                                : 'KaTrain-style: runs a fast engine review on load (uses “Fast Visits”) so graphs/points lost fill in quickly.'}
                                        </p>

                                        <div className="space-y-2 min-w-0">
                                            <label htmlFor="settings-legacy-game-encoding" className={labelClass}>{tSettingsLabel('GIB / NGF encoding', uiLang)}</label>
                                            <select
                                                id="settings-legacy-game-encoding"
                                                value={settings.legacyGameEncoding}
                                                onChange={(e) => {
                                                    if (isLegacyGameEncoding(e.target.value)) updateSettings({ legacyGameEncoding: e.target.value });
                                                }}
                                                aria-describedby="settings-legacy-game-encoding-help"
                                                className={`${selectClass} w-full min-w-0 max-w-full`}
                                            >
                                                {LEGACY_GAME_ENCODING_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                                            </select>
                                            <p id="settings-legacy-game-encoding-help" className={subtextClass}>
                                                {isZh
                                                    ? SETTINGS_HELP_ZH.legacyEncoding
                                                    : 'Auto tries UTF-8, then Korean. If names look wrong, choose the file’s language and import again. GIB and NGF records are saved as SGF. SGF files use their own encoding.'}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-pv-animation-time" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('PV Animation Time (sec)', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-pv-animation-time"
                                                    min={0}
                                                    step={0.05}
                                                    value={settings.animPvTimeSeconds ?? DEFAULT_ANIM_PV_TIME}
                                                    onChange={(e) =>
                                                        updateSettings({
                                                            animPvTimeSeconds: Math.max(0, parseFloat(e.target.value || String(DEFAULT_ANIM_PV_TIME))),
                                                        })
                                                    }
                                                    className={inputClass}
                                                />
                                                <p className={subtextClass}>
                                                    {isZh
                                                        ? SETTINGS_HELP_ZH.pvAnimTime
                                                        : 'KaTrain-style PV animation speed (0 disables animation).'}
                                                </p>
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-pv-animation-moves" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('PV Animation Moves', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-pv-animation-moves"
                                                    min={0}
                                                    step={1}
                                                    value={settings.animPvMoves ?? DEFAULT_ANIM_PV_MOVES}
                                                    onChange={(e) =>
                                                        updateSettings({
                                                            animPvMoves: Math.max(0, Math.round(parseFloat(e.target.value || String(DEFAULT_ANIM_PV_MOVES)))),
                                                        })
                                                    }
                                                    className={inputClass}
                                                />
                                                <p className={subtextClass}>
                                                    {isZh
                                                        ? SETTINGS_HELP_ZH.pvAnimMoves
                                                        : 'How many moves of a variation to lay on the board (0 shows the whole sequence at once).'}
                                                </p>
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor="settings-game-rules" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '對局規則' : 'Rules'}</label>
                                                <select
                                                    id="settings-game-rules"
                                                    value={settings.gameRules}
                                                    onChange={(e) => updateSettings({ gameRules: e.target.value as GameSettings['gameRules'] })}
                                                    className={selectClass}
                                                >
                                                    {RULES_OPTIONS.map((option) => {
                                                        const localized = localizedRules(option, uiLang);
                                                        return (
                                                            <option key={option.id} value={option.id}>
                                                                {option.id === 'japanese'
                                                                    ? (isZh ? `${localized.label}（KaTrain 預設）` : `${localized.label} (KaTrain default)`)
                                                                    : localized.label}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                                <p className={subtextClass}>{localizedRulesOf(settings.gameRules, uiLang).summary}</p>
                                            </div>
                                        </div>
                                    </div>  
                                </div>
                            </div>  
                        )}  
                
                        {activeTab === 'analysis' && (  
                            <div
                                id="panel-analysis"
                                role="tabpanel"
                                aria-labelledby="tab-analysis"
                                tabIndex={0}
                            >  
                                {/* Analysis detail: the Coach/Pro switch the panels carry, findable here too */}
                                <div className={sectionClass} data-settings-analysis-experience="true">
                                    <h3 className={sectionTitleClass}>{isZh ? '分析詳細程度' : 'Analysis Detail'}</h3>
                                    <div className="mt-4 space-y-2">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-experience" className={labelClass}>{isZh ? '顯示模式' : 'Detail level'}</label>
                                            <select
                                                id="settings-analysis-experience"
                                                value={settings.analysisExperience}
                                                onChange={(e) => updateSettings({ analysisExperience: e.target.value as GameSettings['analysisExperience'] })}
                                                className="ui-input text-[var(--ui-text)] rounded px-2 py-1 text-sm border"
                                            >
                                                <option value="coach">{isZh ? '教練模式（簡明）' : 'Coach'}</option>
                                                <option value="pro">{isZh ? '專業模式（完整數據）' : 'Pro'}</option>
                                            </select>
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh
                                                ? '教練模式聚焦於著手品質與白話指引；專業模式會完整顯示勝率、目差、計算次數、策略機率與引擎細節。此開關與分析面板上方同步。'
                                                : 'Coach keeps the review to move quality and plain-language guidance. Pro adds win rate, score, visits, policy and the engine\'s own detail everywhere. The same switch sits at the top of the Analysis panel.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Analysis Overlays Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{isZh ? '棋盤分析圖層' : 'Analysis Overlays'}</h3>

                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-show-children" className={labelClass}>{isZh ? `顯示分支子節點 (${shortcutLabels['toggle-children']})` : `Show Children (${shortcutLabels['toggle-children']})`}</label>
                                            <input
                                                id="settings-analysis-show-children"
                                                type="checkbox"
                                                checked={settings.analysisShowChildren}
                                                onChange={(e) => updateSettings({ analysisShowChildren: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-evaluation-dots" className={labelClass}>{isZh ? `評估圓點 (${shortcutLabels['toggle-eval']})` : `Evaluation Dots (${shortcutLabels['toggle-eval']})`}</label>
                                            <input
                                                id="settings-analysis-evaluation-dots"
                                                type="checkbox"
                                                checked={settings.analysisShowEval}
                                                onChange={(e) => updateSettings({ analysisShowEval: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-top-moves" className={labelClass}>{isZh ? `AI 推薦選點 (${shortcutLabels['toggle-hints']})` : `Top Moves (Hints) (${shortcutLabels['toggle-hints']})`}</label>
                                            <input
                                                id="settings-analysis-top-moves"
                                                type="checkbox"
                                                checked={settings.analysisShowHints}
                                                onChange={(e) => updateSettings({ analysisShowHints: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-policy" className={labelClass}>{isZh ? `策略熱力圖 (${shortcutLabels['toggle-policy']})` : `Move Heatmap (${shortcutLabels['toggle-policy']})`}</label>
                                            <input
                                                id="settings-analysis-policy"
                                                type="checkbox"
                                                checked={settings.analysisShowPolicy}
                                                onChange={(e) => updateSettings({ analysisShowPolicy: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className={rowClass}>
                                            <label htmlFor="settings-analysis-ownership" className={labelClass}>{isZh ? `領地歸屬圖 (${shortcutLabels['toggle-territory']})` : `Ownership (Territory) (${shortcutLabels['toggle-territory']})`}</label>
                                            <input
                                                id="settings-analysis-ownership"
                                                type="checkbox"
                                                checked={settings.analysisShowOwnership}
                                                onChange={(e) => updateSettings({ analysisShowOwnership: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>

                                        <div className="pt-2 border-t border-[var(--ui-border)] space-y-4">
                                            <h4 className={sectionTitleClass}>{isZh ? 'KaTrain 提示標籤' : 'KaTrain Hint Labels'}</h4>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-evaluation-theme" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '評估配色主題' : 'Evaluation Theme'}</label>
                                                    <select
                                                        id="settings-analysis-evaluation-theme"
                                                        value={settings.trainerTheme ?? 'theme:normal'}
                                                        onChange={(e) => updateSettings({ trainerTheme: e.target.value as GameSettings['trainerTheme'] })}
                                                        className={selectClass}
                                                    >
                                                        <option value="theme:normal">{isZh ? '標準配色' : 'Normal'}</option>
                                                        <option value="theme:red-green-colourblind">{isZh ? '紅綠色弱友善' : 'Red/Green colorblind'}</option>
                                                    </select>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-low-visits-threshold" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '低計算量門檻' : 'Low Visits Threshold'}</label>
                                                    <DraftNumberInput
                                                        id="settings-analysis-low-visits-threshold"
                                                        min={1}
                                                        step={1}
                                                        value={settings.trainerLowVisits}
                                                        onChange={(e) => updateSettings({ trainerLowVisits: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                                                        className={inputClass}
                                                    />
                                                    <p className={subtextClass}>{isZh ? '計算次數低於此門檻的候選點會以淡色顯示，表示引擎尚未深入閱讀。' : 'Candidates searched fewer times than this are drawn faded: the engine has barely looked at them, so their numbers are rough.'}</p>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-primary-label" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '主要標籤數值' : 'Primary Label'}</label>
                                                    <select
                                                        id="settings-analysis-primary-label"
                                                        value={settings.trainerTopMovesShow}
                                                        onChange={(e) => updateSettings({ trainerTopMovesShow: e.target.value as GameSettings['trainerTopMovesShow'] })}
                                                        className={selectClass}
                                                    >
                                                        {TOP_MOVE_METRIC_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <p className={subtextClass}>{isZh ? '顯示在棋盤上每個推薦選點中央的主要數值。' : 'The figure written on each top-move hint on the board.'}</p>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-secondary-label" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '次要標籤數值' : 'Secondary Label'}</label>
                                                    <select
                                                        id="settings-analysis-secondary-label"
                                                        value={settings.trainerTopMovesShowSecondary}
                                                        onChange={(e) =>
                                                            updateSettings({ trainerTopMovesShowSecondary: e.target.value as GameSettings['trainerTopMovesShowSecondary'] })
                                                        }
                                                        className={selectClass}
                                                    >
                                                        {TOP_MOVE_METRIC_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <p className={subtextClass}>{isZh ? '顯示在主要數值下方較小的第二組數據。' : 'A second, smaller figure under the first on each hint.'}</p>
                                                </div>

                                                <div className="space-y-1">
                                                    <label htmlFor="settings-analysis-policy-heatmap" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? `熱力圖指標 (${shortcutLabels['cycle-policy-metric']})` : `Heatmap Metric (${shortcutLabels['cycle-policy-metric']})`}</label>
                                                    <select
                                                        id="settings-analysis-policy-heatmap"
                                                        value={settings.analysisPolicyMetric ?? 'policy'}
                                                        onChange={(e) => updateSettings({ analysisPolicyMetric: e.target.value as GameSettings['analysisPolicyMetric'] })}
                                                        className={selectClass}
                                                    >
                                                        {POLICY_HEATMAP_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div className={rowClass}>
                                                    <div>
                                                        <label htmlFor="settings-analysis-extra-precision" className={labelClass}>{isZh ? '高小數位精度' : 'Extra Precision'}</label>
                                                        <p className={subtextClass}>{isZh ? '目差損失顯示到小數點後兩位（預設為一位）。' : 'Show points lost to two decimals instead of one.'}</p>
                                                    </div>
                                                    <input
                                                        id="settings-analysis-extra-precision"
                                                        type="checkbox"
                                                        checked={settings.trainerExtraPrecision}
                                                        onChange={(e) => updateSettings({ trainerExtraPrecision: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <div>
                                                        <label htmlFor="settings-analysis-show-ai-dots" className={labelClass}>{isZh ? '顯示 AI 著手圓點' : 'Show AI Dots'}</label>
                                                        <p className={subtextClass}>{isZh ? 'AI 落子時也繪製評估圓點，而不只顯示在人類著手上。' : 'Draw the quality dot on moves the AI played, not only on yours.'}</p>
                                                    </div>
                                                    <input
                                                        id="settings-analysis-show-ai-dots"
                                                        type="checkbox"
                                                        checked={settings.trainerEvalShowAi}
                                                        onChange={(e) => updateSettings({ trainerEvalShowAi: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <label
                                                        htmlFor="settings-analysis-save-analysis"
                                                        className={labelClass}
                                                        title={isZh ? '匯出 SGF 時寫入 KT / KA 分析資料，重新開啟棋譜即可保留分析結果。' : 'Embed KT and KA analysis data when exporting SGF so reviewed games reopen with cached analysis.'}
                                                    >
                                                        {isZh ? '在 SGF 中儲存分析資料' : 'Save analysis in SGF'}
                                                    </label>
                                                    <input
                                                        id="settings-analysis-save-analysis"
                                                        type="checkbox"
                                                        checked={settings.trainerSaveAnalysis}
                                                        onChange={(e) => updateSettings({ trainerSaveAnalysis: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>

                                                <div className={rowClass}>
                                                    <label htmlFor="settings-analysis-save-sgf-marks" className={labelClass}>{isZh ? '儲存 SGF 標記（X / 方框）' : 'Save SGF marks (X / square)'}</label>
                                                    <input
                                                        id="settings-analysis-save-sgf-marks"
                                                        type="checkbox"
                                                        checked={settings.trainerSaveMarks}
                                                        onChange={(e) => updateSettings({ trainerSaveMarks: e.target.checked })}
                                                        className="toggle"
                                                    />
                                                </div>
                                            </div>

                                            <div className={rowClass}>
                                                <div>
                                                    <label htmlFor="settings-analysis-lock-ai-details" className={labelClass}>{isZh ? '對弈時隱藏 AI 細節' : 'Lock AI details (Play mode)'}</label>
                                                    <p className={subtextClass}>{isZh ? '在對弈模式下隱藏引擎的逐手細節（變化圖、策略、推薦點），避免對局時看到提示。' : "In Play mode, hide the engine's move-by-move detail (PV, policy, top move) so a game against the AI is played without it."}</p>
                                                </div>
                                                <input
                                                    id="settings-analysis-lock-ai-details"
                                                    type="checkbox"
                                                    checked={settings.trainerLockAi}
                                                    onChange={(e) => updateSettings({ trainerLockAi: e.target.checked })}
                                                    className="toggle"
                                                />
                                            </div>
                                        </div>
                                    </div>  
                                </div>
                
                                {/* Groups the two mistake-flagging controls; named for the
                                    group rather than repeating its first field's label. */}
                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{isZh ? '失誤標記' : 'Mistake Highlighting'}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className="space-y-2">
                                            <label htmlFor="settings-analysis-last-n-eval-dots" className="text-[var(--ui-text-muted)] block">{isZh ? '顯示最近 N 手評估圓點' : 'Show Last N Eval Dots'}</label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    id="settings-analysis-last-n-eval-dots"
                                                    type="range"
                                                    min="0"
                                                    max="10"
                                                    value={settings.showLastNMistakes}
                                                    onChange={(e) => updateSettings({ showLastNMistakes: parseInt(e.target.value, 10) })}
                                                    className="h-11 flex-1 lg:h-6"
                                                />
                                                <span className="text-[var(--ui-text)] font-mono w-8 text-right">{settings.showLastNMistakes}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? `在最近 ${settings.showLastNMistakes} 手上顯示 KaTrain 風格的彩色評估圓點。`
                                                    : `Shows KaTrain-style colored dots on the last ${settings.showLastNMistakes} moves.`}
                                            </p>
                                        </div>

                                        <div className="space-y-2">
                                            <label htmlFor="settings-analysis-mistake-threshold" className="text-[var(--ui-text-muted)] block">{isZh ? '失誤門檻（目）' : 'Mistake Threshold (Points)'}</label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    id="settings-analysis-mistake-threshold"
                                                    type="range"
                                                    min="0.5"
                                                    max="10"
                                                    step="0.5"
                                                    value={settings.mistakeThreshold ?? 3.0}
                                                    onChange={(e) => updateSettings({ mistakeThreshold: parseFloat(e.target.value) })}
                                                    className="h-11 flex-1 lg:h-6"
                                                />
                                                <span className="text-[var(--ui-text)] font-mono w-10 text-right">{(settings.mistakeThreshold ?? 3.0).toFixed(1)}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? '跳轉「上一個／下一個失誤」時，判定為失誤的最小掉目數。'
                                                    : 'Minimum points lost to consider a move a mistake for navigation.'}
                                            </p>
                                        </div>
                                    </div>  
                                </div>
                
                                {/* Teach Mode Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{isZh ? '教學模式' : 'Teach Mode'}</h3>
                                    <p className={`${subtextClass} mt-2`}>
                                        {isZh
                                            ? 'KaTrain 風格分析後自動悔棋：依掉目數決定。小於 1 代表機率，大於等於 1 代表最多重試分支數。'
                                            : 'KaTrain-style auto-undo after analysis based on points lost. Values < 1 are treated as a probability; values ≥ 1 are treated as a max variation count.'}
                                    </p>

                                    <div className="mt-4 space-y-3">
                                        {DEFAULT_EVAL_THRESHOLDS.map((fallbackThr, i) => {
                                            const thr = settings.trainerEvalThresholds?.[i] ?? fallbackThr;
                                            const undo = settings.teachNumUndoPrompts?.[i] ?? 0;
                                            const showDot = settings.trainerShowDots?.[i] ?? true;
                                            const saveFeedback = settings.trainerSaveFeedback?.[i] ?? false;

                                            return (
                                                <div
                                                    key={`teach-${i}`}
                                                    className={[
                                                        'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start',
                                                        i > 0 ? 'border-t border-[var(--ui-border)] pt-3' : '',
                                                    ].join(' ')}
                                                >
                                                    {/* Six groups of the same four labels stacked into two dozen
                                                        look-alike fields on a phone, with the row number only in
                                                        screen-reader text. */}
                                                    <div className="col-span-full text-xs font-semibold ui-text-muted" aria-hidden="true">
                                                        {isZh ? `區間 ${i + 1} · 掉目 ${thr} 目起` : `Band ${i + 1} · from ${thr} points lost`}
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label htmlFor={`settings-teach-threshold-${i}`} className="text-[var(--ui-text-muted)] block text-xs">
                                                            {isZh ? '≥ 門檻' : '≥ Threshold'}
                                                            <span className="sr-only"> {isZh ? `第 ${i + 1} 列` : `row ${i + 1}`}</span>
                                                        </label>
                                                        <DraftNumberInput
                                                            id={`settings-teach-threshold-${i}`}
                                                            step={0.1}
                                                            value={thr}
                                                            onChange={(e) => {
                                                                const v = parseFloat(e.target.value || '0');
                                                                const next = [...(settings.trainerEvalThresholds ?? DEFAULT_EVAL_THRESHOLDS)];
                                                                next[i] = v;
                                                                updateSettings({ trainerEvalThresholds: next });
                                                            }}
                                                            className={inputClass}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label htmlFor={`settings-teach-undo-${i}`} className="text-[var(--ui-text-muted)] block text-xs">
                                                            {isZh ? '自動悔棋' : 'Undo'}
                                                            <span className="sr-only"> {isZh ? `第 ${i + 1} 列` : `row ${i + 1}`}</span>
                                                        </label>
                                                        <DraftNumberInput
                                                            id={`settings-teach-undo-${i}`}
                                                            min={0}
                                                            step={0.1}
                                                            value={undo}
                                                            onChange={(e) => {
                                                                const v = Math.max(0, parseFloat(e.target.value || '0'));
                                                                const next = [...(settings.teachNumUndoPrompts ?? [])];
                                                                next[i] = v;
                                                                updateSettings({ teachNumUndoPrompts: next });
                                                            }}
                                                            className={inputClass}
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <label htmlFor={`settings-teach-show-dots-${i}`} className="text-[var(--ui-text-muted)] text-xs">
                                                            {isZh ? '顯示圓點' : 'Show dots'}
                                                            <span className="sr-only"> {isZh ? `第 ${i + 1} 列` : `row ${i + 1}`}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-show-dots-${i}`}
                                                            type="checkbox"
                                                            checked={showDot}
                                                            onChange={(e) => {
                                                                const next = [
                                                                    ...(settings.trainerShowDots?.length ? settings.trainerShowDots : DEFAULT_SHOW_DOTS),
                                                                ];
                                                                next[i] = e.target.checked;
                                                                updateSettings({ trainerShowDots: next });
                                                            }}
                                                            className="toggle"
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <label htmlFor={`settings-teach-save-sgf-${i}`} className="text-[var(--ui-text-muted)] text-xs">
                                                            {isZh ? '寫入 SGF' : 'Save SGF'}
                                                            <span className="sr-only"> {isZh ? `第 ${i + 1} 列` : `row ${i + 1}`}</span>
                                                        </label>
                                                        <input
                                                            id={`settings-teach-save-sgf-${i}`}
                                                            type="checkbox"
                                                            checked={saveFeedback}
                                                            onChange={(e) => {
                                                                const next = [
                                                                    ...(settings.trainerSaveFeedback?.length ? settings.trainerSaveFeedback : DEFAULT_SAVE_FEEDBACK),
                                                                ];
                                                                next[i] = e.target.checked;
                                                                updateSettings({ trainerSaveFeedback: next });
                                                            }}
                                                            className="toggle"
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        <p className={subtextClass}>
                                            {isZh
                                                ? '對應 KaTrain 教學設定：門檻決定評估圓點顏色分級；「寫入 SGF」控制是否自動附加回饋註解。'
                                                : 'Matches KaTrain’s teacher config: thresholds define dot color classes; “Save SGF” controls auto-feedback comments.'}
                                        </p>
                                    </div>  
                                </div>
                            </div>  
                        )}  
                
                        {activeTab === 'ai' && (  
                            <div
                                id="panel-ai"
                                role="tabpanel"
                                aria-labelledby="tab-ai"
                                tabIndex={0}
                            > 
                                {/* AI Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{isZh ? 'AI 策略' : 'AI'}</h3>

                                    <div className="mt-4 space-y-2">
                                        <label htmlFor="settings-ai-strategy" className="text-[var(--ui-text-muted)] block">{isZh ? '對弈策略' : 'Strategy'}</label>
                                        <select
                                            id="settings-ai-strategy"
                                            value={settings.aiStrategy}
                                            onChange={(e) => updateSettings({ aiStrategy: e.target.value as GameSettings['aiStrategy'] })}
                                            className={selectClass}
                                        >
                                            <option value="default">{isZh ? '預設（引擎最佳一手）' : 'Default (engine top move)'}</option>
                                            <option value="human">{isZh ? '人類棋風（KataGo 人類網路）' : 'Human (KataGo human net)'}</option>
                                            <option value="handicap">{isZh ? '讓子專用（KataHandicap）' : 'KataHandicap (KaTrain)'}</option>
                                            <option value="antimirror">{isZh ? '破模仿棋（KataAntiMirror）' : 'KataAntiMirror (KaTrain)'}</option>
                                            <option value="rank">{isZh ? '棋力分級（KaTrain Rank）' : 'Rank (KaTrain)'}</option>
                                            <option value="simple">{isZh ? '簡明領地（Simple Ownership）' : 'Simple Ownership (KaTrain)'}</option>
                                            <option value="settle">{isZh ? '安定棋形（Settle Stones）' : 'Settle Stones (KaTrain)'}</option>
                                            <option value="scoreloss">{isZh ? '目差損失（ScoreLoss 降棋力）' : 'ScoreLoss (weaker)'}</option>
                                            <option value="policy">{isZh ? '純策略網路（Policy）' : 'Policy'}</option>
                                            <option value="weighted">{isZh ? '加權策略（Policy Weighted）' : 'Policy Weighted'}</option>
                                            <option value="jigo">{isZh ? '控分和棋（Jigo）' : 'Jigo (KaTrain)'}</option>
                                            <option value="pick">{isZh ? '隨機抽樣（Pick）' : 'Pick (KaTrain)'}</option>
                                            <option value="local">{isZh ? '局部跟應（Local）' : 'Local (KaTrain)'}</option>
                                            <option value="tenuki">{isZh ? '脫先優先（Tenuki）' : 'Tenuki (KaTrain)'}</option>
                                            <option value="territory">{isZh ? '實地派（Territory）' : 'Territory (KaTrain)'}</option>
                                            <option value="influence">{isZh ? '厚勢派（Influence）' : 'Influence (KaTrain)'}</option>
                                        </select>
                                    </div>

                                    <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2">
                                        <span className="text-sm text-[var(--ui-text-muted)]">{isZh ? '預估棋力' : 'Estimated strength'}</span>
                                        <span
                                            className="text-sm font-semibold text-[var(--ui-text)]"
                                            data-ai-strength={aiStrength.label ?? 'none'}
                                            title={describeAiStrength(aiStrength, uiLang)}
                                        >
                                            {aiStrength.label ?? '—'}
                                        </span>
                                    </div>
                                    {/* A calibrated rank is already the row above; the sentence
                                        only adds something for full strength, imitation, or none. */}
                                    {(!aiStrength.calibrated || aiStrength.imitates || !aiStrength.label) && (
                                        <p className={subtextClass}>{describeAiStrength(aiStrength, uiLang)}</p>
                                    )}

                                    {settings.aiStrategy === 'handicap' && (
                                        <div className="mt-3 space-y-3">
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? '全棋力 KataGo 透過調整搜尋優勢（PDA），在讓子局中持續施壓而不提早妥協。'
                                                    : 'Full-strength KataGo reading the board as if one side had more search, so it keeps pressing in a handicap game instead of settling for a decided result.'}
                                            </p>
                                            <div className="flex items-center justify-between gap-3">
                                                <label htmlFor="settings-ai-handicap-automatic" className={labelClass}>
                                                    {isZh ? '依讓子數自動設定' : 'Set automatically from handicap'}
                                                </label>
                                                <input
                                                    id="settings-ai-handicap-automatic"
                                                    type="checkbox"
                                                    checked={settings.aiHandicapAutomatic !== false}
                                                    onChange={(e) => updateSettings({ aiHandicapAutomatic: e.target.checked })}
                                                    className="toggle"
                                                />
                                            </div>
                                            {settings.aiHandicapAutomatic === false ? (
                                                <div className="space-y-1">
                                                    <label htmlFor="settings-ai-handicap-pda" className="text-[var(--ui-text-muted)] block text-sm">
                                                        {isZh ? '搜尋優勢（PDA）' : 'Search advantage'}
                                                    </label>
                                                    <DraftNumberInput
                                                        id="settings-ai-handicap-pda"
                                                        step={0.25}
                                                        min={-HANDICAP_PDA_LIMIT}
                                                        max={HANDICAP_PDA_LIMIT}
                                                        value={settings.aiHandicapPda ?? 0}
                                                        onChange={(e) => updateSettings({ aiHandicapPda: clampHandicapPda(parseFloat(e.target.value || '0')) })}
                                                        className={inputClass}
                                                    />
                                                    <p className={subtextClass}>
                                                        {describeHandicapPda(clampHandicapPda(settings.aiHandicapPda ?? 0))}
                                                    </p>
                                                </div>
                                            ) : (
                                                <p className={subtextClass}>
                                                    {describeHandicapPda(
                                                        automaticHandicapPda({ handicapStones: handicapStoneCount, komi })
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'antimirror' && (
                                        <p className={`${subtextClass} mt-3`}>
                                            {isZh
                                                ? '偵測對手是否下模仿棋，必要時搶佔天元或碰靠對手天元之子以打破對稱，其餘時候正常下棋。'
                                                : 'Watches for mirror go and breaks the symmetry when it sees it — taking the centre point, or leaning on an opponent stone already sitting there. Plays its normal game otherwise.'}
                                        </p>
                                    )}

                                    {settings.aiStrategy === 'rank' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-rank-kyu" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '級位數值（Kyu Rank）' : 'Kyu Rank'}</label>
                                            <DraftNumberInput
                                                id="settings-ai-rank-kyu"
                                                step={0.5}
                                                value={settings.aiRankKyu}
                                                onChange={(e) => updateSettings({ aiRankKyu: parseFloat(e.target.value || '0') })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? 'KaTrain 校準的分級策略選點（例如：4 = 4級、0 = 1段、-3 = 4段）。'
                                                    : 'KaTrain’s calibrated rank-based policy picking (e.g. 4 = 4k, 0 = 1d, -3 = 4d).'}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'scoreloss' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-scoreloss-strength" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '強度係數（c）' : 'Strength (c)'}</label>
                                            <DraftNumberInput
                                                id="settings-ai-scoreloss-strength"
                                                min={0}
                                                step={0.05}
                                                value={settings.aiScoreLossStrength}
                                                onChange={(e) => updateSettings({ aiScoreLossStrength: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {isZh ? '數值越高越接近最佳一手；數值越低越容易隨機下出較弱的著手。' : 'Higher = plays closer to best move; lower = more random among worse moves.'}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'jigo' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-jigo-target-score" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '目標目差' : 'Target Score'}</label>
                                            <DraftNumberInput
                                                id="settings-ai-jigo-target-score"
                                                step={0.1}
                                                value={settings.aiJigoTargetScore}
                                                onChange={(e) => updateSettings({ aiJigoTargetScore: parseFloat(e.target.value || '0') })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? <>選擇最接近此目標 <span className="font-mono">scoreLead</span> 的著手（以當下行棋方視角計算）。</>
                                                    : <>Chooses the move whose <span className="font-mono">scoreLead</span> is closest to this (for the side to play).</>}
                                            </p>
                                        </div>
                                    )}

                                    {(settings.aiStrategy === 'simple' || settings.aiStrategy === 'settle') && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-max-points-lost" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Max Pt Lost', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-max-points-lost"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipMaxPointsLost}
                                                    onChange={(e) => updateSettings({ aiOwnershipMaxPointsLost: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-settled-weight" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Settled Wt', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-settled-weight"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipSettledWeight}
                                                    onChange={(e) => updateSettings({ aiOwnershipSettledWeight: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-opponent-factor" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Opp Fac', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-opponent-factor"
                                                    min={0}
                                                    step={0.1}
                                                    value={settings.aiOwnershipOpponentFac}
                                                    onChange={(e) => updateSettings({ aiOwnershipOpponentFac: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-min-visits" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Min Visits', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-min-visits"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiOwnershipMinVisits}
                                                    onChange={(e) => updateSettings({ aiOwnershipMinVisits: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-attach-penalty" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Attach Pen', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-attach-penalty"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipAttachPenalty}
                                                    onChange={(e) => updateSettings({ aiOwnershipAttachPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-ownership-tenuki-penalty" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Tenuki Pen', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-ownership-tenuki-penalty"
                                                    min={0}
                                                    step={0.25}
                                                    value={settings.aiOwnershipTenukiPenalty}
                                                    onChange={(e) => updateSettings({ aiOwnershipTenukiPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? `KaTrain ${settings.aiStrategy}：依每手領地歸屬（較慢）偏好「安定」結果。`
                                                    : `KaTrain ${settings.aiStrategy}: uses per-move ownership (slower) to favor “settled” outcomes.`}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'policy' && (
                                        <div className="mt-3 space-y-1">
                                            <label htmlFor="settings-ai-policy-opening-moves" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Opening Moves', uiLang)}</label>
                                            <DraftNumberInput
                                                id="settings-ai-policy-opening-moves"
                                                min={0}
                                                step={1}
                                                value={settings.aiPolicyOpeningMoves}
                                                onChange={(e) => updateSettings({ aiPolicyOpeningMoves: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? '前 N 手使用加權策略抽樣（KaTrain 風格）。'
                                                    : 'For the first N moves, uses weighted policy sampling (KaTrain-like).'}
                                            </p>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'weighted' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-override" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Override', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-weighted-override"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiWeightedPickOverride}
                                                    onChange={(e) => updateSettings({ aiWeightedPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-weaken" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Weaken', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-weighted-weaken"
                                                    min={0.01}
                                                    step={0.05}
                                                    value={settings.aiWeightedWeakenFac}
                                                    onChange={(e) => updateSettings({ aiWeightedWeakenFac: Math.max(0.01, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-weighted-lower" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Lower', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-weighted-lower"
                                                    min={0}
                                                    step={0.001}
                                                    value={settings.aiWeightedLowerBound}
                                                    onChange={(e) => updateSettings({ aiWeightedLowerBound: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? <>以與 <span className="font-mono">policy^(1/weaken)</span> 成比例的機率抽樣高於 <span className="font-mono">lower</span> 的著手；除非最高策略著手超過 <span className="font-mono">override</span>。</>
                                                    : <>Samples moves with probability proportional to <span className="font-mono">policy^(1/weaken)</span> above <span className="font-mono">lower</span>, unless the top policy move exceeds <span className="font-mono">override</span>.</>}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'pick' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-override" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Override', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-pick-override"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiPickPickOverride}
                                                    onChange={(e) => updateSettings({ aiPickPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick N', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-pick-n"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiPickPickN}
                                                    onChange={(e) => updateSettings({ aiPickPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick Frac', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-pick-frac"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiPickPickFrac}
                                                    onChange={(e) => updateSettings({ aiPickPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? <>KaTrain 抽取式策略：均勻抽取 <span className="font-mono">pick_frac×合法手 + pick_n</span> 手，再下其中策略最高者。</>
                                                    : <>KaTrain pick-based policy: sample <span className="font-mono">pick_frac*legal + pick_n</span> moves uniformly, then play the best policy among them.</>}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'local' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-override" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Override', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-local-override"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiLocalPickOverride}
                                                    onChange={(e) => updateSettings({ aiLocalPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-stddev" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Stddev', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-local-stddev"
                                                    min={0.1}
                                                    step={0.5}
                                                    value={settings.aiLocalStddev}
                                                    onChange={(e) => updateSettings({ aiLocalStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-endgame" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Endgame', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-local-endgame"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiLocalEndgame}
                                                    onChange={(e) => updateSettings({ aiLocalEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick N', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-local-pick-n"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiLocalPickN}
                                                    onChange={(e) => updateSettings({ aiLocalPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-local-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick Frac', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-local-pick-frac"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiLocalPickFrac}
                                                    onChange={(e) => updateSettings({ aiLocalPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? 'KaTrain 局部：依上一手附近的高斯權重抽樣，再選其中策略最高者。'
                                                    : 'KaTrain local: weights sampling by a Gaussian around the previous move (then picks the best policy among sampled moves).'}
                                            </div>
                                        </div>
                                    )}

                                    {settings.aiStrategy === 'tenuki' && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-override" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Override', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-tenuki-override"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiTenukiPickOverride}
                                                    onChange={(e) => updateSettings({ aiTenukiPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-stddev" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Stddev', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-tenuki-stddev"
                                                    min={0.1}
                                                    step={0.5}
                                                    value={settings.aiTenukiStddev}
                                                    onChange={(e) => updateSettings({ aiTenukiStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-endgame" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Endgame', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-tenuki-endgame"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiTenukiEndgame}
                                                    onChange={(e) => updateSettings({ aiTenukiEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick N', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-tenuki-pick-n"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiTenukiPickN}
                                                    onChange={(e) => updateSettings({ aiTenukiPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-tenuki-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick Frac', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-tenuki-pick-frac"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiTenukiPickFrac}
                                                    onChange={(e) => updateSettings({ aiTenukiPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? <>KaTrain 脫先：以 <span className="font-mono">1 − Gaussian</span> 權重抽樣（偏好遠離上一手）。</>
                                                    : <>KaTrain tenuki: weights sampling by <span className="font-mono">1 - Gaussian</span> around the previous move (prefers far away).</>}
                                            </div>
                                        </div>
                                    )}

                                    {(settings.aiStrategy === 'influence' || settings.aiStrategy === 'territory') && (
                                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-override" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Override', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-override"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickOverride : settings.aiTerritoryPickOverride}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickOverride: v } : { aiTerritoryPickOverride: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-threshold" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Threshold', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-threshold"
                                                    min={0}
                                                    step={0.5}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceThreshold : settings.aiTerritoryThreshold}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseFloat(e.target.value || '0'));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceThreshold: v } : { aiTerritoryThreshold: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-line-weight" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Line Wt', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-line-weight"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceLineWeight : settings.aiTerritoryLineWeight}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceLineWeight: v } : { aiTerritoryLineWeight: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-pick-n" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick N', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-pick-n"
                                                    min={0}
                                                    step={1}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickN : settings.aiTerritoryPickN}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickN: v } : { aiTerritoryPickN: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-pick-frac" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Pick Frac', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-pick-frac"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluencePickFrac : settings.aiTerritoryPickFrac}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluencePickFrac: v } : { aiTerritoryPickFrac: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="settings-ai-edge-endgame" className="text-[var(--ui-text-muted)] block text-sm">{tSettingsLabel('Endgame', uiLang)}</label>
                                                <DraftNumberInput
                                                    id="settings-ai-edge-endgame"
                                                    min={0}
                                                    max={1}
                                                    step={0.05}
                                                    value={settings.aiStrategy === 'influence' ? settings.aiInfluenceEndgame : settings.aiTerritoryEndgame}
                                                    onChange={(e) => {
                                                        const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                                        updateSettings(settings.aiStrategy === 'influence' ? { aiInfluenceEndgame: v } : { aiTerritoryEndgame: v });
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                            <div className={`col-span-1 sm:col-span-2 lg:col-span-3 ${subtextClass}`}>
                                                {isZh
                                                    ? <>KaTrain {settings.aiStrategy}：依離邊距離權重，參數為 <span className="font-mono">threshold</span> 與 <span className="font-mono">line_weight</span>。</>
                                                    : <>KaTrain {settings.aiStrategy}: distance-from-edge weights with <span className="font-mono">threshold</span> and <span className="font-mono">line_weight</span>.</>}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                {/* Human SL Section */}
                                <div className={sectionClass}>
                                    <h3 className={sectionTitleClass}>{isZh ? '人類下法預測' : 'Human-like moves'}</h3>
                                    <div className="mt-4 space-y-4">
                                        <div className={rowClass}>
                                            <label htmlFor="settings-human-sl-enabled" className={labelClass}>
                                                {isZh ? '顯示人類棋手可能下法' : 'Show what a human would play'}
                                            </label>
                                            <input
                                                id="settings-human-sl-enabled"
                                                type="checkbox"
                                                checked={settings.humanSlEnabled}
                                                onChange={(e) => updateSettings({ humanSlEnabled: e.target.checked })}
                                                className="toggle"
                                            />
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh
                                                ? `KataGo 人類網路會預測特定棋力的人類棋手最可能下哪一手，而非 AI 最佳著手。此為額外權重檔（${KATAGO_HUMAN_MODEL_SIZE}），首次啟用時下載，不會影響原本的 AI 分析結果。`
                                                : `KataGo's human network predicts the move a player of a given rank would make, rather than the best move. It is a second set of weights (${KATAGO_HUMAN_MODEL_SIZE}) downloaded on first use, and it never changes the analysis itself.`}
                                        </p>

                                        {settings.humanSlEnabled || settings.aiStrategy === 'human' ? (
                                            <>
                                                <div className="space-y-2">
                                                    <label htmlFor="settings-human-sl-profile" className="text-[var(--ui-text-muted)] block">
                                                        {isZh ? '模擬棋力設定檔' : 'Player profile'}
                                                    </label>
                                                    <select
                                                        id="settings-human-sl-profile"
                                                        value={settings.humanSlProfile}
                                                        onChange={(e) => updateSettings({ humanSlProfile: e.target.value })}
                                                        className={selectClass}
                                                    >
                                                        {KATAGO_HUMAN_PROFILES.map((profile) => (
                                                            <option key={profile} value={profile}>
                                                                {describeHumanProfile(profile, uiLang)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                {settings.aiStrategy === 'human' ? (
                                                    <div className="space-y-2">
                                                        <label htmlFor="settings-human-sl-bot-style" className="text-[var(--ui-text-muted)] block">
                                                            {isZh ? '對手風格' : 'Opponent plays'}
                                                        </label>
                                                        <select
                                                            id="settings-human-sl-bot-style"
                                                            value={settings.humanSlBotStyle}
                                                            onChange={(e) =>
                                                                updateSettings({
                                                                    humanSlBotStyle: e.target.value === 'search' ? 'search' : 'imitate',
                                                                })
                                                            }
                                                            className={selectClass}
                                                        >
                                                            <option value="imitate">{isZh ? '忠實模仿該棋力（包含人類常見失誤）' : 'Like the rank, mistakes and all'}</option>
                                                            <option value="search">{isZh ? '人類棋形＋引擎搜尋（避開明顯惡手）' : 'Human shapes, backed by the search'}</option>
                                                        </select>
                                                        <p className={subtextClass}>
                                                            {isZh
                                                                ? '前者完全模仿該段級位的真實下法；後者保留人類選點風格但由引擎搜尋排除明顯壞棋，實際棋力會明顯高於標示段位。'
                                                                : "KataGo ships both: the first imitates the profile faithfully, the second keeps the human's choice of moves but lets the search steer away from the bad ones, which plays a good deal stronger than the rank."}
                                                        </p>
                                                    </div>
                                                ) : null}

                                                <div className="space-y-2">
                                                    <label htmlFor="settings-human-sl-source" className="text-[var(--ui-text-muted)] block">
                                                        {isZh ? '策略熱力圖來源' : 'Policy overlay shows'}
                                                    </label>
                                                    <select
                                                        id="settings-human-sl-source"
                                                        value={settings.analysisPolicySource}
                                                        onChange={(e) =>
                                                            updateSettings({
                                                                analysisPolicySource: e.target.value === 'human' ? 'human' : 'engine',
                                                            })
                                                        }
                                                        className={selectClass}
                                                    >
                                                        <option value="engine">{isZh ? '引擎策略' : 'Engine policy'}</option>
                                                        <option value="human">{isZh ? '人類策略' : 'Human policy'}</option>
                                                    </select>
                                                </div>

                                                <div className="space-y-2">
                                                    <label htmlFor="settings-human-sl-url" className="text-[var(--ui-text-muted)] block">
                                                        {isZh ? '人類模型網址' : 'Human model URL'}
                                                    </label>
                                                    <input
                                                        id="settings-human-sl-url"
                                                        type="text"
                                                        value={humanBlobUrlRef.current && settings.humanSlModelUrl === humanBlobUrlRef.current ? '' : settings.humanSlModelUrl}
                                                        onChange={(e) => updateSettings({ humanSlModelUrl: e.target.value })}
                                                        className={`${inputClass} text-xs`}
                                                        placeholder={KATAGO_HUMAN_MODEL_URL}
                                                    />
                                                    <p className={subtextClass}>
                                                        {isZh ? (
                                                            <>官方下載連結不支援跨網域讀取，請自行託管、放進 <span className="font-mono">{publicUrl('models/')}</span>，或從下方載入本機檔案。</>
                                                        ) : (
                                                            <>The official download does not allow cross-origin fetches, so either host the file yourself, put it under <span className="font-mono">{publicUrl('models/')}</span>, or load it from disk below.</>
                                                        )}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <button
                                                            type="button"
                                                            className={pillButtonClass}
                                                            onClick={() => humanModelUploadInputRef.current?.click()}
                                                        >
                                                            {isZh ? '載入人類模型權重' : 'Load Human Weights'}
                                                        </button>
                                                        {humanModelFileName ? (
                                                            <button type="button" className={pillButtonClass} onClick={handleClearHumanUpload}>
                                                                {isZh ? '清除' : 'Clear'}
                                                            </button>
                                                        ) : null}
                                                        <input
                                                            ref={humanModelUploadInputRef}
                                                            type="file"
                                                            accept={MODEL_UPLOAD_ACCEPT}
                                                            onChange={handleHumanModelUpload}
                                                            className="hidden"
                                                        />
                                                    </div>
                                                    {humanModelFileName ? (
                                                        <p className={subtextClass}>
                                                            {isZh ? (
                                                                <>本次工作階段使用 <span className="font-mono">{humanModelFileName}</span>。</>
                                                            ) : (
                                                                <>Using <span className="font-mono">{humanModelFileName}</span> for this session only.</>
                                                            )}
                                                        </p>
                                                    ) : null}
                                                    {humanModelError ? (
                                                        <p className="text-xs text-[var(--ui-danger,#ef4444)]">{humanModelError}</p>
                                                    ) : null}
                                                </div>
                                            </>
                                        ) : null}
                                    </div>
                                </div>

                                {/* KataGo Section */}  
                                <div className={sectionClass}>  
                                    <h3 className={sectionTitleClass}>{isZh ? 'KataGo 引擎' : 'KataGo'}</h3>

                                    <div className="mt-3">
                                        <AnalysisModelNotice modelUrl={settings.katagoModelUrl} modelName={engineModelName} />
                                    </div>

                                    <div className="mt-4 space-y-2">
                                        <label htmlFor="settings-katago-model-url" className="text-[var(--ui-text-muted)] block">{isZh ? '模型網址' : 'Model URL'}</label>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                className={modelPillClass(isSmallModelSelected)}
                                                aria-pressed={isSmallModelSelected}
                                                onClick={() => selectBundledModel(SMALL_MODEL_URL)}
                                                title={
                                                    mobilePreferLight
                                                        ? (isZh ? '手機建議：輕量權重較不易閃退' : 'Phone recommendation: lightweight weights are more stable')
                                                        : (isZh ? '輕量測試權重，適合快速體驗' : 'Lightweight test weights for trying the app')
                                                }
                                            >
                                                {mobilePreferLight
                                                    ? (isZh ? '輕量測試模型（手機建議）' : 'Small Model (phone pick)')
                                                    : (isZh ? '輕量測試模型' : 'Small Model (test)')}
                                            </button>
                                            <button
                                                type="button"
                                                className={modelPillClass(isRecommendedModelSelected)}
                                                aria-pressed={isRecommendedModelSelected}
                                                onClick={() => { void selectRecommendedB18Model(); }}
                                                title={
                                                    mobilePreferLight
                                                        ? (isZh ? `強力 b18（${KATAGO_RECOMMENDED_MODEL_SIZE}）在手機上可能閃退` : `Strong b18 (${KATAGO_RECOMMENDED_MODEL_SIZE}) may crash on phones`)
                                                        : (isZh ? `較強的 b18 瀏覽器權重（${KATAGO_RECOMMENDED_MODEL_SIZE}，本機路徑）` : `Stronger b18 browser weights (${KATAGO_RECOMMENDED_MODEL_SIZE}, same-origin)`)
                                                }
                                            >
                                                {isZh ? `強力 b18（${KATAGO_RECOMMENDED_MODEL_SIZE}）` : `Strong b18 (${KATAGO_RECOMMENDED_MODEL_SIZE})`}
                                            </button>
                                        </div>
                                        <input
                                            id="settings-katago-model-url"
                                            type="text"
                                            value={settings.katagoModelUrl}
                                            onChange={(e) => updateSettings({ katagoModelUrl: e.target.value })}
                                            className={`${inputClass} text-xs`}
                                            placeholder={SMALL_MODEL_URL}
                                        />
                                        <p className={subtextClass}>
                                            {mobilePreferLight ? (
                                                isZh ? (
                                                    <>此裝置為手機／平板，已自動建議「輕量測試模型」。強力 b18 在 Safari／WebGPU 很容易記憶體不足閃退；若仍要切換會先跳出警告。</>
                                                ) : (
                                                    <>This phone/tablet automatically prefers the lightweight test model. Strong b18 often crashes Safari/WebGPU; switching to it will ask for confirmation.</>
                                                )
                                            ) : isZh ? (
                                                <>桌機一鍵推薦可使用本機 <span className="font-mono">{RECOMMENDED_MODEL_LOCAL_URL}</span>。官方最新網路（含 transformer）多半僅適合桌面原生 KataGo／KaTrain；瀏覽器因 CORS 無法直接抓遠端權重，請改「下載」後「選擇本機權重檔」。</>
                                            ) : (
                                                <>On desktop, one-click Strong b18 uses <span className="font-mono">{RECOMMENDED_MODEL_LOCAL_URL}</span>. Official newest nets (often transformers) are for desktop KataGo / KaTrain; browsers cannot fetch remote weights for analysis (CORS) — Download, then Choose local weights.</>
                                            )}
                                        </p>
                                        {downloadError ? (
                                            <p className="text-xs text-[var(--ui-danger)] leading-relaxed">{downloadError}</p>
                                        ) : null}
                                        <div className="space-y-1">
                                            <div className="text-xs text-[var(--ui-text-faint)]">
                                                {isZh ? '選擇本機權重檔（.bin.gz）' : 'Choose local weights (.bin.gz)'}
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    className={modelPillClass(isUploadedModel)}
                                                    aria-pressed={isUploadedModel}
                                                    onClick={() => modelUploadInputRef.current?.click()}
                                                >
                                                    {isZh ? '選擇本機權重檔' : 'Choose local weights'}
                                                </button>
                                                {isUploadedModel ? (
                                                    <button
                                                        type="button"
                                                        className={pillButtonClass}
                                                        onClick={handleClearUpload}
                                                    >
                                                        {isZh ? '清除本機權重' : 'Clear local weights'}
                                                    </button>
                                                ) : null}
                                            </div>
                                            <input
                                                ref={modelUploadInputRef}
                                                type="file"
                                                accept={MODEL_UPLOAD_ACCEPT}
                                                onChange={handleModelUpload}
                                                className="hidden"
                                            />
                                            {isUploadedModel ? (
                                                <div
                                                    className="rounded-lg border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] px-3 py-2 text-xs text-[var(--ui-text)]"
                                                    data-katago-uploaded-model-summary="true"
                                                >
                                                    <div className="font-semibold">
                                                        {isZh ? '目前使用此瀏覽器本機權重' : 'Active local browser weights'}
                                                    </div>
                                                    <div className="mt-1 min-w-0 truncate font-mono">
                                                        {uploadedModelInfo?.name ?? (isZh ? '本機權重' : 'Local weights')}
                                                    </div>
                                                    <div className="mt-1 text-[var(--ui-text-muted)]">
                                                        {uploadedModelInfo
                                                            ? `${formatUploadedModelSize(uploadedModelInfo.size)}${uploadedModelSavedLabel ? ` / ${isZh ? '已存於此裝置' : 'saved on device'} ${uploadedModelSavedLabel}` : ''}`
                                                            : (isZh ? '僅存於此瀏覽器的 IndexedDB，不會上傳到伺服器。' : 'Stored in this browser IndexedDB only — not uploaded to a server.')}
                                                    </div>
                                                </div>
                                            ) : null}
                                            {modelUploadError ? (
                                                <p className="text-xs text-[var(--ui-danger)] leading-relaxed">
                                                    {modelUploadError}
                                                </p>
                                            ) : null}
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? `${modelBudgetLabel}。壓縮檔超過預算時執行期記憶體更容易爆；大型 b28／b40／transformer 請用桌面版 KataGo。`
                                                    : `${modelBudgetLabel}. Files over budget often OOM at runtime; large b28/b40/transformer nets need desktop KataGo.`}
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <button
                                                type="button"
                                                className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-left transition-colors hover:bg-[var(--ui-surface-2)]"
                                                aria-expanded={officialModelsOpen}
                                                aria-controls={officialModelsOpen ? 'settings-official-models' : undefined}
                                                onClick={() => setOfficialModelsOpen((open) => !open)}
                                            >
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-base font-semibold text-[var(--ui-text)]">{isZh ? '官方模型下載清單' : 'Official model downloads'}</span>
                                                    <span className="block text-sm text-[var(--ui-text-faint)]">{isZh ? `${officialModels.length} 個可選 KataGo 網路權重` : `${officialModels.length} optional KataGo networks`}</span>
                                                </span>
                                                <FaChevronDown
                                                    aria-hidden="true"
                                                    className={`shrink-0 text-[var(--ui-text-muted)] transition-transform ${officialModelsOpen ? 'rotate-180' : ''}`}
                                                />
                                            </button>
                                            {officialModelsOpen ? (
                                            <div id="settings-official-models" className="space-y-3">
                                            <p className="text-sm text-[var(--ui-text-muted)] leading-relaxed">
                                                {isZh
                                                    ? `瀏覽器可一鍵載入的只有同網域／允許跨域的小型權重（建議 ≤ ${practicalLoadMaxLabel}）。katagotraining.org 上的 b28／b40 因 CORS 無法直接「下載並載入」，且體積通常只適合桌面版；iPhone 請用「瀏覽器推薦」的本機 b18。`
                                                    : `Only same-origin / CORS-friendly small nets can one-click load here (suggested ≤ ${practicalLoadMaxLabel}). katagotraining.org b28/b40 block browser fetch (CORS) and are for desktop KataGo; on iPhone use the browser-recommended local b18.`}
                                            </p>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {officialModels.map((model) => {
                                                    const recommendLabel = localizeOfficialRecommend(
                                                        model.recommend,
                                                        isZh ? 'zh-TW' : 'en',
                                                    );
                                                    const badgeLabel = localizeOfficialBadge(
                                                        model.badge,
                                                        isZh ? 'zh-TW' : 'en',
                                                    );
                                                    const isDownloadingModel = downloadingUrl === model.url;
                                                    const isActiveLocal =
                                                        isUploadedModel &&
                                                        !!uploadedModelInfo?.name &&
                                                        (uploadedModelInfo.name.includes(model.name) ||
                                                            model.name.includes(
                                                                uploadedModelInfo.name.replace(/\.(?:bin|txt)(?:\.gz)?$/i, ''),
                                                            ));
                                                    const downloadLabel = isDownloadingModel
                                                        ? downloadProgress === null
                                                            ? (isZh ? '下載中...' : 'Downloading...')
                                                            : (isZh ? `下載中 ${downloadProgress}%` : `Downloading ${downloadProgress}%`)
                                                        : (isZh ? '下載並載入' : 'Download & Load');
                                                    const loadBlocked =
                                                        model.browserUnsupported ||
                                                        model.browserLoadable === false ||
                                                        model.corsBlocked === true;
                                                    const loadHint = describeOfficialLoadBlock(
                                                        model,
                                                        practicalLoadMaxLabel,
                                                        isZh ? 'zh-TW' : 'en',
                                                    );
                                                    return (
                                                    <div
                                                        key={model.url}
                                                        className={modelCardClass}
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="text-base font-semibold leading-snug">{model.label}</span>
                                                            {recommendLabel ? (
                                                                <span className={modelRecommendBadgeClass}>
                                                                    {recommendLabel}
                                                                </span>
                                                            ) : null}
                                                            {badgeLabel ? (
                                                                <span className={modelBadgeClass}>
                                                                    {badgeLabel}
                                                                </span>
                                                            ) : null}
                                                            <span className="ml-auto text-sm text-[var(--ui-text-muted)] tabular-nums">{model.size}</span>
                                                        </div>
                                                        <div className="mt-1.5 text-sm text-[var(--ui-text-muted)] font-mono truncate">
                                                            {model.name}
                                                        </div>
                                                        <div className="mt-1 text-sm text-[var(--ui-text-faint)]">
                                                            {isZh ? `發布日期 ${model.uploaded}` : `Uploaded ${model.uploaded}`}
                                                        </div>
                                                        {model.corsBlocked ? (
                                                            <p className="mt-1.5 text-sm text-[var(--ui-danger)]">
                                                                {isZh ? '遠端主機禁止瀏覽器直接抓取（CORS）— 無法一鍵載入' : 'Host blocks browser fetch (CORS) — cannot one-click load'}
                                                            </p>
                                                        ) : model.browserUnsupported ? (
                                                            <p className="mt-1.5 text-sm text-[var(--ui-danger)]">
                                                                {isZh ? '此架構瀏覽器引擎不支援（請用桌面版）' : 'Architecture unsupported in this browser engine'}
                                                            </p>
                                                        ) : model.browserLoadable === false ? (
                                                            <p className="mt-1.5 text-sm text-[var(--ui-danger)]">
                                                                {isZh ? `超過瀏覽器可安全載入範圍（建議 ≤ ${practicalLoadMaxLabel}）` : `Over safe browser load size (suggested ≤ ${practicalLoadMaxLabel})`}
                                                            </p>
                                                        ) : null}
                                                        <div className="mt-3 flex flex-wrap items-center gap-2">
                                                            <button
                                                                type="button"
                                                                className={modelPrimaryActionClass}
                                                                onClick={() => { void handleDownloadAndLoad(model); }}
                                                                disabled={isDownloadingModel || loadBlocked}
                                                                aria-label={
                                                                    isDownloadingModel
                                                                        ? `${downloadLabel} ${model.name}`
                                                                        : (isZh ? `下載並載入 ${model.name}` : `Download and load ${model.name}`)
                                                                }
                                                                title={loadHint ?? undefined}
                                                            >
                                                                {downloadLabel}
                                                            </button>
                                                            {isDownloadingModel ? (
                                                                <span
                                                                    className="shrink-0 min-w-[5.5rem] overflow-hidden rounded-full border border-[var(--ui-accent)] bg-[var(--ui-surface)] text-xs text-[var(--ui-accent)]"
                                                                    role="progressbar"
                                                                    aria-label={isZh ? `正在下載 ${model.name}` : `Downloading ${model.name}`}
                                                                    aria-valuemin={downloadProgress === null ? undefined : 0}
                                                                    aria-valuemax={downloadProgress === null ? undefined : 100}
                                                                    aria-valuenow={downloadProgress === null ? undefined : downloadProgress}
                                                                    data-katago-model-download-progress="true"
                                                                >
                                                                    <span className="relative block h-6">
                                                                        <span
                                                                            className={[
                                                                                'absolute inset-y-0 left-0 bg-[var(--ui-accent-soft)]',
                                                                                downloadProgress === null ? 'w-full animate-pulse' : '',
                                                                            ].join(' ')}
                                                                            style={
                                                                                downloadProgress === null
                                                                                    ? undefined
                                                                                    : { width: `${downloadProgress}%` }
                                                                            }
                                                                            aria-hidden="true"
                                                                        />
                                                                        <span className="relative z-10 flex h-full items-center justify-center px-2 font-mono">
                                                                            {downloadProgress === null ? '...' : `${downloadProgress}%`}
                                                                        </span>
                                                                    </span>
                                                                </span>
                                                            ) : isActiveLocal ? (
                                                                <span className="text-sm text-[var(--ui-accent)]">
                                                                    {isZh ? '目前使用中' : 'In use'}
                                                                </span>
                                                            ) : null}
                                                            <a
                                                                href={model.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className={`${modelActionClass} max-sm:hidden`}
                                                                title={isZh ? `另開分頁下載 ${model.name}` : `Open download for ${model.name}`}
                                                            >
                                                                {isZh ? '另開下載' : 'Open download'}
                                                            </a>
                                                            <button
                                                                type="button"
                                                                className={modelActionClass}
                                                                onClick={() => handleCopyUrl(model.url)}
                                                                aria-label={
                                                                    copiedUrl === model.url
                                                                        ? (isZh ? `已複製 ${model.name} 網址` : `Copied URL for ${model.name}`)
                                                                        : (isZh ? `複製 ${model.name} 網址` : `Copy URL for ${model.name}`)
                                                                }
                                                            >
                                                                {copiedUrl === model.url ? (isZh ? '已複製' : 'Copied') : (isZh ? '複製網址' : 'Copy URL')}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    );
                                                })}
                                            </div>
                                            {downloadError ? (
                                                <p className="text-sm text-[var(--ui-danger)] leading-relaxed">{downloadError}</p>
                                            ) : null}
                                            <p className="text-sm text-[var(--ui-text-faint)] leading-relaxed">
                                                {isZh
                                                    ? '「瀏覽器推薦」才適合此 App 一鍵載入。清單上的大型／遠端網路是給桌面版 KataGo／KaTrain 參考；灰色的「下載並載入」代表此瀏覽器無法直接完成。'
                                                    : 'Only Browser pick is meant for one-click load in this app. Large / remote nets are listed for desktop KataGo / KaTrain; a disabled Download & Load means this browser cannot finish it.'}
                                            </p>
                                            </div>
                                            ) : null}
                                        </div>
                                        <div className="space-y-2">
                                            <div id="settings-katago-backend-label" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '運算後端' : 'Backend'}</div>
                                            <div
                                                id="settings-katago-backend"
                                                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                                                role="radiogroup"
                                                aria-labelledby="settings-katago-backend-label"
                                                data-settings-search-id="settings-katago-backend"
                                                data-katago-backend-selector="true"
                                            >
                                                {backendOptions.map((option) => {
                                                    const active = settings.katagoBackend === option.value;
                                                    const available = isKataGoBackendAvailable(option.value, webGpuAvailability);
                                                    return (
                                                        <button
                                                            key={option.value}
                                                            type="button"
                                                            className={backendCardClass(active, available)}
                                                            role="radio"
                                                            aria-checked={active}
                                                            aria-disabled={!available}
                                                            tabIndex={active ? 0 : -1}
                                                            data-katago-backend-option={option.value}
                                                            data-katago-backend-available={available}
                                                            onClick={() => {
                                                                if (!available) return;
                                                                updateSettings({ katagoBackend: option.value });
                                                            }}
                                                            onKeyDown={(event) => handleBackendOptionKeyDown(event, option.value)}
                                                        >
                                                            <span
                                                                className={[
                                                                    'grid h-9 w-9 shrink-0 place-items-center rounded-md border',
                                                                    !available
                                                                        ? 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text-faint)]'
                                                                        : active
                                                                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)] text-[var(--ui-accent-contrast)]'
                                                                        : 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-accent)]',
                                                                ].join(' ')}
                                                                aria-hidden="true"
                                                            >
                                                                {option.icon}
                                                            </span>
                                                            <span className="min-w-0 flex-1">
                                                                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                                                    <span className="truncate text-sm font-semibold">{option.label}</span>
                                                                    {option.badge ? (
                                                                        <span className="rounded-full border border-[var(--ui-accent)] px-1.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wide text-[var(--ui-accent)]">
                                                                            {option.badge}
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                                <span className="mt-1 block text-xs ui-text-muted">
                                                                    {available ? option.description : option.unavailableDescription ?? (isZh ? '無法使用' : 'Unavailable')}
                                                                </span>
                                                            </span>
                                                            {active ? (
                                                                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ui-accent)] text-[0.625rem] text-[var(--ui-accent-contrast)]">
                                                                    <FaCheck aria-hidden="true" />
                                                                </span>
                                                            ) : null}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        <p className={subtextClass} data-katago-backend-status="true">
                                            {isZh ? '目前引擎：' : 'Engine: '}<span className="font-mono">{activeBackendLabel}</span>
                                            {isBackendFallback ? (
                                                <>
                                                    {' '}
                                                    {isZh ? '（由 ' : 'fallback from '}<span className="font-mono">{requestedBackendLabel}</span>{isZh ? ' 降級）' : ''}
                                                </>
                                            ) : null}
                                            {engineModelLabel ? (
                                                <>
                                                    {' '}
                                                    · <span className="font-mono" title={engineModelLabel}>{engineModelLabel}</span>
                                                </>
                                            ) : null}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-visits" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '思考次數（Visits）' : 'Visits'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-visits"
                                                min={16}
                                                max={ENGINE_MAX_VISITS}
                                                value={settings.katagoVisits}
                                                onChange={(e) => updateSettings({ katagoVisits: clampSettingsVisits(parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{isZh ? '即時分析開啟時，每一手要計算的局面次數。數值越高越準確但越慢；與分析面板中的快捷檔位同步。' : 'How many positions the search reads per move while live analysis is on. More is stronger and slower; the presets in the Analysis panel set the same number.'}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-fast-review-depth" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '快速覆盤深度' : 'Fast review depth'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-fast-review-depth"
                                                min={MIN_ANALYSIS_VISITS}
                                                max={ENGINE_MAX_VISITS}
                                                value={settings.katagoFastVisits}
                                                onChange={(e) => updateSettings({ katagoFastVisits: clampSettingsVisits(parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <div className="flex flex-wrap gap-1.5" role="group" aria-label={isZh ? '快速覆盤深度預設值' : 'Fast review depth presets'}>
                                                {FAST_REVIEW_VISIT_PRESETS.map((preset) => {
                                                    const active = settings.katagoFastVisits === preset;
                                                    return (
                                                        <button
                                                            key={preset}
                                                            type="button"
                                                            className={[
                                                                pillButtonClass,
                                                                active ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-text)]' : '',
                                                            ].join(' ')}
                                                            aria-pressed={active}
                                                            data-fast-review-visit-preset={preset}
                                                            onClick={() => updateSettings({ katagoFastVisits: preset })}
                                                        >
                                                            {preset}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className={subtextClass}>{isZh ? '用於快速覆盤與載入 SGF 時的自動分析。' : 'Used by Fast review and load-time SGF analysis.'}</p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2 text-left transition-colors hover:bg-[var(--ui-surface-2)]"
                                        aria-expanded={advancedEngineOpen}
                                        aria-controls={advancedEngineOpen ? 'settings-advanced-engine' : undefined}
                                        onClick={() => setAdvancedEngineOpen((open) => !open)}
                                    >
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-medium text-[var(--ui-text)]">{isZh ? '進階引擎調校' : 'Advanced engine tuning'}</span>
                                            <span className="block text-xs text-[var(--ui-text-faint)]">{isZh ? '運算上限、搜尋行為與分析輸出設定' : 'Limits, search behavior, and analysis output'}</span>
                                        </span>
                                        <FaChevronDown
                                            aria-hidden="true"
                                            className={`shrink-0 text-[var(--ui-text-muted)] transition-transform ${advancedEngineOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    {advancedEngineOpen ? (
                                    <div id="settings-advanced-engine">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-max-time" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '最大思考時間（毫秒）' : 'Max Time (ms)'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-max-time"
                                                min={ENGINE_FIELD_RANGE.katagoMaxTimeMs.min}
                                                max={ENGINE_FIELD_RANGE.katagoMaxTimeMs.max}
                                                value={settings.katagoMaxTimeMs}
                                                onChange={(e) => updateSettings({ katagoMaxTimeMs: clampEngineField('katagoMaxTimeMs', parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-batch-size" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '批次大小（Batch Size）' : 'Batch Size'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-batch-size"
                                                min={ENGINE_FIELD_RANGE.katagoBatchSize.min}
                                                max={ENGINE_FIELD_RANGE.katagoBatchSize.max}
                                                value={settings.katagoBatchSize}
                                                onChange={(e) => updateSettings({ katagoBatchSize: clampEngineField('katagoBatchSize', parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-max-children" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '最大展開分支數' : 'Max Children'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-max-children"
                                                min={ENGINE_FIELD_RANGE.katagoMaxChildren.min}
                                                max={ENGINE_FIELD_RANGE.katagoMaxChildren.max}
                                                value={settings.katagoMaxChildren}
                                                onChange={(e) => updateSettings({ katagoMaxChildren: clampEngineField('katagoMaxChildren', parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-top-moves" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '顯示推薦選點數（Top Moves）' : 'Top Moves'}</label>
                                        <DraftNumberInput
                                            id="settings-katago-top-moves"
                                            min={ENGINE_FIELD_RANGE.katagoTopK.min}
                                            max={ENGINE_FIELD_RANGE.katagoTopK.max}
                                            value={settings.katagoTopK}
                                            onChange={(e) => updateSettings({ katagoTopK: clampEngineField('katagoTopK', parseInt(e.target.value || '0', 10)) })}
                                            className={inputClass}
                                        />
                                    </div>

                                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-wide-root-noise" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '根節點探索雜訊（Wide Root Noise）' : 'Wide Root Noise'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-wide-root-noise"
                                                min={0}
                                                step={0.01}
                                                value={settings.katagoWideRootNoise}
                                                onChange={(e) => updateSettings({ katagoWideRootNoise: Math.max(0, parseFloat(e.target.value || '0')) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{isZh ? 'KaTrain 預設為 0.04；設為 0 可獲得最強且最穩定的結果。' : 'KaTrain default is 0.04; set 0 for strongest/most stable.'}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-root-policy-temperature" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '根節點策略溫度（Root Policy Temperature）' : 'Root Policy Temperature'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-root-policy-temperature"
                                                min={0.01}
                                                max={100}
                                                step={0.05}
                                                value={settings.katagoRootPolicyTemperature}
                                                onChange={(e) =>
                                                    updateSettings({
                                                        katagoRootPolicyTemperature: Math.min(
                                                            100,
                                                            Math.max(0.01, parseFloat(e.target.value || '1'))
                                                        ),
                                                    })
                                                }
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>
                                                {isZh
                                                    ? '大於 1 會使根節點策略更平緩以探索更多著手；設為 1 則維持原始分布。與探索雜訊不同，不會引入隨機性，也不影響回報的策略值。'
                                                    : "KataGo's rootPolicyTemperature. Above 1 flattens the policy at the root so the search looks at more moves; 1 leaves it alone. Unlike wide root noise it adds nothing random, and it never changes the policy that is reported."}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-pv-len" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '變化圖長度（PV Len）' : 'PV Len'}</label>
                                            <DraftNumberInput
                                                id="settings-katago-pv-len"
                                                min={ENGINE_FIELD_RANGE.katagoAnalysisPvLen.min}
                                                max={ENGINE_FIELD_RANGE.katagoAnalysisPvLen.max}
                                                step={1}
                                                value={settings.katagoAnalysisPvLen}
                                                onChange={(e) => updateSettings({ katagoAnalysisPvLen: clampEngineField('katagoAnalysisPvLen', parseInt(e.target.value || '0', 10)) })}
                                                className={inputClass}
                                            />
                                            <p className={subtextClass}>{isZh ? 'KataGo analysisPVLen（第一手之後要輸出的後續手數）。' : 'KataGo analysisPVLen (moves after the first).'}</p>
                                        </div>
                                    </div>

                                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-ownership" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '領地計算模式' : 'Ownership'}</label>
                                            <select
                                                id="settings-katago-ownership"
                                                value={settings.katagoOwnershipMode}
                                                onChange={(e) => updateSettings({ katagoOwnershipMode: e.target.value as 'root' | 'tree' })}
                                                className={selectClass}
                                            >
                                                <option value="tree">{isZh ? '搜尋樹平均（KaTrain 標準）' : 'Tree-averaged (KaTrain)'}</option>
                                                <option value="root">{isZh ? '僅根節點（較快）' : 'Root-only (faster)'}</option>
                                            </select>
                                            <p className={subtextClass}>
                                                {isZh ? 'KaTrain 預設使用搜尋樹平均；僅根節點可停用逐手領地以加快速度。' : 'KaTrain uses tree-averaged ownership; root-only disables per-move ownership for speed.'}
                                            </p>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="settings-katago-reuse-tree" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '重複使用搜尋樹' : 'Reuse Search Tree'}</label>
                                            <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                                <input
                                                    id="settings-katago-reuse-tree"
                                                    type="checkbox"
                                                    checked={settings.katagoReuseTree}
                                                    onChange={(e) => updateSettings({ katagoReuseTree: e.target.checked })}
                                                    className="rounded"
                                                />
                                                <span>{isZh ? '啟用（較快）' : 'Enable (faster)'}</span>
                                            </div>
                                            <p className={subtextClass}>
                                                {isZh ? '沿用先前的計算結果以加速連續分析。' : 'Speeds up continuous analysis by continuing from previous visits.'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-randomize-symmetry" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '隨機對稱變換' : 'Randomize Symmetry'}</label>
                                        <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                            <input
                                                id="settings-katago-randomize-symmetry"
                                                type="checkbox"
                                                checked={settings.katagoNnRandomize}
                                                onChange={(e) => updateSettings({ katagoNnRandomize: e.target.checked })}
                                                className="rounded"
                                            />
                                            <span>{isZh ? '啟用（nnRandomize）' : 'Enable (nnRandomize)'}</span>
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh ? '符合 KataGo 預設；關閉後可獲得完全固定的分析結果。' : 'Matches KataGo defaults; disable for deterministic/stable analysis.'}
                                        </p>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-conservative-pass" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '保守虛手（Conservative Pass）' : 'Conservative Pass'}</label>
                                        <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                            <input
                                                id="settings-katago-conservative-pass"
                                                type="checkbox"
                                                checked={settings.katagoConservativePass}
                                                onChange={(e) => updateSettings({ katagoConservativePass: e.target.checked })}
                                                className="rounded"
                                            />
                                            <span>{isZh ? '啟用（conservativePass）' : 'Enable (conservativePass)'}</span>
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh ? 'KaTrain 預設：在根節點抑制「虛手直接終局」的判定傾向。' : 'KaTrain default: suppresses “pass ends game” features at the root.'}
                                        </p>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <label htmlFor="settings-katago-fill-dame-before-pass" className="text-[var(--ui-text-muted)] block text-sm">{isZh ? '虛手前先填單官' : 'Fill Dame Before Pass'}</label>
                                        <div className="flex items-center space-x-2 text-sm text-[var(--ui-text-muted)]">
                                            <input
                                                id="settings-katago-fill-dame-before-pass"
                                                type="checkbox"
                                                checked={settings.katagoFillDameBeforePass}
                                                onChange={(e) => updateSettings({ katagoFillDameBeforePass: e.target.checked })}
                                                className="rounded"
                                            />
                                            <span>{isZh ? '啟用（fillDameBeforePass）' : 'Enable (fillDameBeforePass)'}</span>
                                        </div>
                                        <p className={subtextClass}>
                                            {isZh
                                                ? '僅在比目法規則下生效：盤面仍有不損目的單官時先填完再虛手。KataGo 官方範例設定預設關閉。'
                                                : "Under territory scoring only: takes passing off the table while a move that costs nothing is still on the board, so dame get filled rather than left for the other player. KataGo's own example configs leave this off."}
                                        </p>
                                    </div>
                                    </div>
                                    ) : null}
                                </div>  
                            </div>  
                        )}  

                        {activeTab === 'shortcuts' && (
                            <div
                                id="panel-shortcuts"
                                role="tabpanel"
                                aria-labelledby="tab-shortcuts"
                                tabIndex={0}
                            >
                                <ShortcutSettingsPanel appLocaleOverride={appLocaleOverride} />
                            </div>
                        )}
                    </div>  
                </div>
                <div className="settings-modal-footer sticky bottom-0 z-10 flex justify-end px-4 sm:px-6 py-4 ui-panel border-t backdrop-blur">
                    <button type="button"
                        onClick={onClose}
                        className="px-5 py-2.5 rounded-lg ui-accent-bg hover:brightness-110 font-semibold shadow-lg shadow-black/20 transition-colors"
                    >
                        {uiSettings.done}
                    </button>
                </div>
            </div>
        </div>
    );
};
