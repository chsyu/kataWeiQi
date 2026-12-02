import React from 'react';
import { shallow } from 'zustand/shallow';
import { useGameStore } from '../store/gameStore';
import { resolveUiLanguage } from '../utils/uiText';

/**
 * One disclosure control shared by both shells. Coach keeps the review focused
 * on decisions and move quality; Pro reveals the engine's comparative data.
 */
export const AnalysisExperienceToggle: React.FC = () => {
  const { experience, updateSettings, appLocale } = useGameStore(
    (state) => ({
      experience: state.settings.analysisExperience,
      updateSettings: state.updateSettings,
      appLocale: state.settings.appLocale,
    }),
    shallow,
  );
  const isEn = resolveUiLanguage(appLocale) === 'en';

  return (
    <div
      className="analysis-experience-toggle"
      role="group"
      aria-label={isEn ? 'Analysis detail' : '分析細節'}
      data-analysis-experience={experience}
    >
      <button
        type="button"
        className={experience === 'coach' ? 'active' : ''}
        aria-pressed={experience === 'coach'}
        title={isEn ? 'Coach: plain-language guidance and move quality' : '教練：白話解說與著手評價'}
        onClick={() => updateSettings({ analysisExperience: 'coach' })}
      >
        {isEn ? 'Coach' : '教練'}
      </button>
      <button
        type="button"
        className={experience === 'pro' ? 'active' : ''}
        aria-pressed={experience === 'pro'}
        title={isEn ? 'Pro: full win rate, score, visits, policy, and engine detail' : '專業：完整勝率、目差、計算次數、策略與引擎細節'}
        onClick={() => updateSettings({ analysisExperience: 'pro' })}
      >
        {isEn ? 'Pro' : '專業'}
      </button>
    </div>
  );
};
