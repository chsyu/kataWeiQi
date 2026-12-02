import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LearnHome } from '../src/features/learn/LearnHome';
import { LearnStrengthChart } from '../src/features/learn/LearnStrengthChart';

const noop = () => undefined;

describe('LearnHome', () => {
  it('renders the learning shell when open', () => {
    const html = renderToStaticMarkup(
      <LearnHome
        open
        onClose={noop}
        onOpenLadder={noop}
        onOpenReport={noop}
        onMistakeDrill={noop}
        onOpenSession={noop}
        onLessons={noop}
        onTsumego={noop}
        onAnalyzeMore={noop}
        onOpenLibrary={noop}
        prepareEngineForLlm={() => ({ ok: true, releasedEngine: true })}
      />,
    );
    expect(html).toContain('data-learn-home="true"');
    expect(html).toContain('學習模式');
    expect(html).toContain('data-learn-strength="true"');
  });

  it('renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      <LearnHome
        open={false}
        onClose={noop}
        onOpenLadder={noop}
        onOpenReport={noop}
        onMistakeDrill={noop}
        onOpenSession={noop}
        onLessons={noop}
        onTsumego={noop}
        onAnalyzeMore={noop}
        onOpenLibrary={noop}
        prepareEngineForLlm={() => ({ ok: true, releasedEngine: true })}
      />,
    );
    expect(html).toBe('');
  });

  it('shows an empty-state chart until enough snapshots exist', () => {
    const html = renderToStaticMarkup(<LearnStrengthChart snapshots={[]} isZh />);
    expect(html).toContain('對局足夠後會顯示棋力曲線');
  });
});
