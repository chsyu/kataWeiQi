import { isSmallKataGoModel } from '../engine/katago/modelDefaults';
import { useGameStore } from '../store/gameStore';
import { resolveUiLanguage } from '../utils/uiText';

export function AnalysisModelNotice({ modelUrl, modelName, onChooseModel }: {
  modelUrl: string;
  modelName?: string | null;
  onChooseModel?: () => void;
}) {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isEn = resolveUiLanguage(appLocale) === 'en';
  if (!isSmallKataGoModel(modelUrl, modelName)) return null;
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
