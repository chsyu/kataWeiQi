import { describe, expect, it } from 'vitest';
import { getMoveInsightCoach } from '../src/utils/moveInsight';
import { localizeMoveInsightDisplay } from '../src/utils/moveInsightLocale';

describe('moveInsightLocale', () => {
  it('translates 3-3 invasion coach text into Traditional Chinese', () => {
    const insight = {
      label: '3-3 Point Invasion',
      detail: 'Invades the 3-3 point.',
      tone: 'tactical' as const,
    };
    const coach = getMoveInsightCoach(insight);
    const localized = localizeMoveInsightDisplay(insight, coach, 'zh-TW');

    expect(localized.label).toBe('三三入侵');
    expect(localized.toneLabel).toBe('戰術');
    expect(localized.coach.beginner).toContain('立刻佔角');
    expect(localized.coach.beginner).not.toMatch(/[A-Za-z]{4,}/);
    expect(localized.coach.checks).toEqual(['厚壁方向', '時機', '引徵']);
  });

  it('keeps English coach text when the UI language is English', () => {
    const insight = {
      label: 'Attachment',
      detail: '',
      tone: 'tactical' as const,
    };
    const coach = getMoveInsightCoach(insight);
    const localized = localizeMoveInsightDisplay(insight, coach, 'en');

    expect(localized.label).toBe('Attachment');
    expect(localized.coach.beginner).toBe(coach.beginner);
  });
});
