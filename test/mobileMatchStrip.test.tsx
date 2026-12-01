import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileMatchStrip } from '../src/components/layout/MobileMatchStrip';

const baseProps = {
  currentPlayer: 'black' as const,
  blackName: 'Alice',
  whiteName: 'Bob',
  blackRank: '3d',
  whiteRank: '2d',
  capturedBlack: 0,
  capturedWhite: 2,
  boardSize: 19,
  komi: 6.5,
  handicap: 0,
};

describe('MobileMatchStrip', () => {
  it('shows who is to move, with names, ranks and captures', () => {
    const html = renderToStaticMarkup(<MobileMatchStrip {...baseProps} />);

    expect(html).toContain('data-mobile-match-strip="true"');
    expect(html).toContain('data-to-move="true"');
    expect(html).toContain('Alice');
    expect(html).toContain('Bob');
    expect(html).toContain('3d');
    // Black's captures are the white stones it took.
    expect(html).toContain('+2');
    expect(html).toContain('<span class="sr-only"> captured</span>');
    expect(html).toContain('<span class="sr-only">to move</span>');
  });

  it('says komi out loud and leaves the repeated facts decorative', () => {
    // Board size and handicap are read out by the bottom control bar, so a
    // second copy here would say them twice. Komi is nowhere else in the mobile
    // shell, so hiding it left a fact the desktop game strip announces with no
    // spoken equivalent on a phone.
    const html = renderToStaticMarkup(<MobileMatchStrip {...baseProps} handicap={4} appLocale="en" />);

    expect(html).toContain('<span class="mobile-match-fact" aria-hidden="true">19×19</span>');
    expect(html).toContain('<span class="mobile-match-fact" aria-hidden="true">H4</span>');
    expect(html).toContain('<span class="mobile-match-fact">komi 6.5</span>');
    expect(html).not.toContain('class="mobile-match-facts" aria-hidden');
  });

  it('falls back to the colours when a game carries no names', () => {
    const htmlEn = renderToStaticMarkup(
      <MobileMatchStrip {...baseProps} blackName="" whiteName="" blackRank="" whiteRank="" appLocale="en" />,
    );
    expect(htmlEn).toContain('Black');
    expect(htmlEn).toContain('White');

    const htmlZh = renderToStaticMarkup(
      <MobileMatchStrip {...baseProps} blackName="" whiteName="" blackRank="" whiteRank="" appLocale="zh-TW" />,
    );
    expect(htmlZh).toContain('黑方');
    expect(htmlZh).toContain('白方');
  });

  it('在開局前與終局後顯示「開始新棋局」按鈕，對局進行中改為「悔棋 / 認輸」按鈕', () => {
    const beforeStartHtml = renderToStaticMarkup(
      <MobileMatchStrip
        {...baseProps}
        appLocale="zh-TW"
        isAiPlaying={true}
        aiColor="white"
        aiStrategy="rank"
        aiRankKyu={-4}
        moveCount={0}
        isGameEnded={false}
        onStartNewGame={() => undefined}
        onUndo={() => undefined}
        onResign={() => undefined}
      />,
    );

    expect(beforeStartHtml).toContain('<span>人類</span>');
    expect(beforeStartHtml).toContain('<span>AI 5段</span>');
    expect(beforeStartHtml).toContain('data-mobile-new-game-button="true"');
    expect(beforeStartHtml).toContain('開始新棋局');
    expect(beforeStartHtml).not.toContain('data-mobile-undo-button="true"');

    const inProgressHtml = renderToStaticMarkup(
      <MobileMatchStrip
        {...baseProps}
        appLocale="zh-TW"
        moveCount={12}
        isGameEnded={false}
        onStartNewGame={() => undefined}
        onUndo={() => undefined}
        onResign={() => undefined}
      />,
    );

    expect(inProgressHtml).toContain('data-mobile-undo-button="true"');
    expect(inProgressHtml).toContain('data-mobile-resign-button="true"');
    expect(inProgressHtml).toContain('悔棋');
    expect(inProgressHtml).toContain('認輸');
    expect(inProgressHtml).not.toContain('data-mobile-new-game-button="true"');

    const endedHtml = renderToStaticMarkup(
      <MobileMatchStrip
        {...baseProps}
        appLocale="zh-TW"
        moveCount={42}
        isGameEnded={true}
        onStartNewGame={() => undefined}
        onUndo={() => undefined}
        onResign={() => undefined}
      />,
    );

    expect(endedHtml).not.toContain('data-mobile-game-result="true"');
    expect(endedHtml).toContain('data-mobile-new-game-button="true"');
    expect(endedHtml).not.toContain('bg-[var(--ui-accent)]');
    expect(endedHtml).not.toContain('data-mobile-resign-button="true"');
  });

  it('提供棋盤上方貼目設定觸發按鈕', () => {
    const html = renderToStaticMarkup(
      <MobileMatchStrip
        {...baseProps}
        appLocale="zh-TW"
        onChangeKomi={() => undefined}
      />,
    );
    const source = readFileSync('src/components/layout/MobileMatchStrip.tsx', 'utf8');

    expect(html).toContain('data-mobile-komi-trigger="true"');
    expect(html).toContain('貼目 6.5');
    expect(source).toContain('data-komi-setup-popover="true"');
  });
});
