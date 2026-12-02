import type { MoveInsight, MoveInsightCoach } from './moveInsight';
import type { UiLanguage } from './uiText';

export function formatShapeCoachNoteBlock(
  insight: MoveInsight,
  coach: MoveInsightCoach,
  options?: { lang?: UiLanguage; label?: string },
): string {
  const lang = options?.lang ?? 'en';
  const label = options?.label ?? insight.label;
  const isZh = lang === 'zh-TW';

  const lines = isZh
    ? [
        `### 形狀教練：${label}`,
        `- 初學：${coach.beginner}`,
        `- 進階：${coach.pro}`,
        `- 檢查：${coach.checks.join('、')}`,
      ]
    : [
        `### Shape coach: ${label}`,
        `- Beginner: ${coach.beginner}`,
        `- Pro: ${coach.pro}`,
        `- Checks: ${coach.checks.join(', ')}`,
      ];

  if (insight.learnMoreUrl) {
    lines.push(
      isZh
        ? `- 深入了解：[${label}](${insight.learnMoreUrl})`
        : `- Learn: [${label}](${insight.learnMoreUrl})`,
    );
  }

  return lines.join('\n');
}

/**
 * Add a generated block to a note, once. Not specific to the shape coach —
 * the board diagram uses it too, which is why it is no longer named for one
 * of its callers.
 */
export function appendNoteBlock(note: string, block: string): string {
  const trimmedBlock = block.trim();
  if (!trimmedBlock) return note;
  if (note.includes(trimmedBlock)) return note;

  const trimmedNote = note.trimEnd();
  return trimmedNote ? `${trimmedNote}\n\n${trimmedBlock}` : trimmedBlock;
}
