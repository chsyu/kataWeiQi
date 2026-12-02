import { describe, expect, it } from 'vitest';
import { appendNoteBlock, formatShapeCoachNoteBlock } from '../src/utils/shapeCoachNote';

describe('shape coach notes', () => {
  const block = formatShapeCoachNoteBlock(
    {
      label: 'Attachment',
      detail: 'Touches an opposing stone directly.',
      tone: 'tactical',
      learnMoreUrl: 'https://senseis.xmp.net/?Attachment',
    },
    {
      beginner: 'An attachment touches an opposing stone.',
      pro: 'Check hane, extend, and crosscut.',
      checks: ['Hane', 'Extend', 'Crosscut'],
    }
  );

  it('formats coach guidance as a compact markdown note block', () => {
    expect(block).toBe(
      [
        '### Shape coach: Attachment',
        '- Beginner: An attachment touches an opposing stone.',
        '- Pro: Check hane, extend, and crosscut.',
        '- Checks: Hane, Extend, Crosscut',
        '- Learn: [Attachment](https://senseis.xmp.net/?Attachment)',
      ].join('\n')
    );
  });

  it('appends coach guidance without duplicating it', () => {
    expect(appendNoteBlock('', block)).toBe(block);
    expect(appendNoteBlock('Opening idea\n', block)).toBe(`Opening idea\n\n${block}`);
    expect(appendNoteBlock(`Opening idea\n\n${block}`, block)).toBe(`Opening idea\n\n${block}`);
  });

  it('formats Traditional Chinese coach guidance for notes', () => {
    const zhBlock = formatShapeCoachNoteBlock(
      {
        label: '3-3 Point Invasion',
        detail: '',
        tone: 'tactical',
      },
      {
        beginner: '三三入侵能立刻佔角，但會送給對方一道厚實的外勢壁。',
        pro: '是否打入，要看這道壁與全局其餘部分的配合是否划算。',
        checks: ['厚壁方向', '時機', '引徵'],
      },
      { lang: 'zh-TW', label: '三三入侵' },
    );

    expect(zhBlock).toBe(
      [
        '### 形狀教練：三三入侵',
        '- 初學：三三入侵能立刻佔角，但會送給對方一道厚實的外勢壁。',
        '- 進階：是否打入，要看這道壁與全局其餘部分的配合是否划算。',
        '- 檢查：厚壁方向、時機、引徵',
      ].join('\n'),
    );
  });
});
