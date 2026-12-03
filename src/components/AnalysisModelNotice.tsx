import {
  isBundledRecommendedB18Model,
  isSmallKataGoModel,
  KATAGO_SMALL_MODEL_PATH,
} from '../engine/katago/modelDefaults';
import { useGameStore } from '../store/gameStore';
import { getDeviceClass } from '../utils/browserModelBudget';
import {
  mobileB18NoticeBody,
  mobileB18NoticeTitle,
  mobileLightweightRecommendBody,
  mobileLightweightRecommendTitle,
  prefersLightweightKataGoModel,
} from '../utils/mobileModelPolicy';
import { publicUrl } from '../utils/publicUrl';
import { resolveUiLanguage } from '../utils/uiText';

export function AnalysisModelNotice({ modelUrl, modelName, onChooseModel }: {
  modelUrl: string;
  modelName?: string | null;
  onChooseModel?: () => void;
}) {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const updateSettings = useGameStore((state) => state.updateSettings);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  const lang = isEn ? 'en' : 'zh-TW';
  const mobilePreferLight = prefersLightweightKataGoModel(getDeviceClass());
  const isSmall = isSmallKataGoModel(modelUrl, modelName);
  const isB18 = isBundledRecommendedB18Model(modelUrl, modelName);

  if (mobilePreferLight && isB18) {
    return (
      <div
        className="rounded-md border border-[var(--ui-danger,#ef4444)] bg-[var(--ui-surface)] p-3 text-sm leading-relaxed text-[var(--ui-text-muted)]"
        data-analysis-model-notice="true"
        data-analysis-model-notice-kind="mobile-b18-risk"
      >
        <p className="font-semibold text-[var(--ui-danger,#ef4444)]">{mobileB18NoticeTitle(lang)}</p>
        <p className="mt-1.5">{mobileB18NoticeBody(lang)}</p>
        <button
          type="button"
          className="mt-3 min-h-12 rounded-md border border-[var(--ui-accent)] px-4 text-sm font-semibold text-[var(--ui-accent)] hover:bg-[var(--ui-accent-soft)]"
          onClick={() => updateSettings({ katagoModelUrl: publicUrl(KATAGO_SMALL_MODEL_PATH) })}
        >
          {isEn ? 'Switch to lightweight model' : '改回輕量測試模型'}
        </button>
      </div>
    );
  }

  if (mobilePreferLight && isSmall) {
    return (
      <div
        className="rounded-md border border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] p-3 text-sm leading-relaxed text-[var(--ui-text-muted)]"
        data-analysis-model-notice="true"
        data-analysis-model-notice-kind="mobile-lightweight"
      >
        <p className="font-semibold text-[var(--ui-text)]">{mobileLightweightRecommendTitle(lang)}</p>
        <p className="mt-1.5">{mobileLightweightRecommendBody(lang)}</p>
        {onChooseModel && (
          <button
            type="button"
            className="mt-3 min-h-12 rounded-md border border-[var(--ui-border)] px-4 text-sm font-semibold text-[var(--ui-accent)] hover:bg-[var(--ui-surface)]"
            onClick={onChooseModel}
          >
            {isEn ? 'Engine settings' : '開啟引擎設定'}
          </button>
        )}
      </div>
    );
  }

  if (!isSmall) return null;
  return (
    <div className="rounded-md border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm leading-relaxed text-[var(--ui-text-muted)]" data-analysis-model-notice="true">
      <p className="font-semibold text-[var(--ui-text)]">
        {isEn ? 'Lightweight test model selected' : '目前使用輕量測試模型'}
      </p>
      <p className="mt-1.5">
        {isEn
          ? 'Useful for trying the app. Choose stronger weights for serious game review; more visits alone cannot replace a stronger model.'
          : '適合快速體驗本程式；若需深入覆盤分析，建議改選更強的權重模型，單純提高思考次數無法取代更強的網路。'}
      </p>
      {onChooseModel && (
        <button type="button" className="mt-3 min-h-12 rounded-md border border-[var(--ui-border)] px-4 text-sm font-semibold text-[var(--ui-accent)] hover:bg-[var(--ui-accent-soft)]" onClick={onChooseModel}>
          {isEn ? 'Choose model' : '選擇模型'}
        </button>
      )}
    </div>
  );
}
