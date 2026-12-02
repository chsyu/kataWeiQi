import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameReportKatrainView } from '../src/components/GameReportKatrainView';
import { getGameReportText } from '../src/utils/gameReportText';
import type { GameReport } from '../src/utils/gameReport';

const emptyReport: GameReport = {
  thresholds: [12, 6, 3, 1.5, 0.5, 0],
  labels: ['≥12', '≥6', '≥3', '≥1.5', '≥0.5', '<0.5'],
  histogram: [
    { black: 0, white: 0 },
    { black: 1, white: 0 },
    { black: 0, white: 2 },
    { black: 3, white: 1 },
    { black: 2, white: 2 },
    { black: 5, white: 4 },
  ],
  stats: {
    black: {
      numMoves: 11,
      accuracy: 72.5,
      meanPtLoss: 1.8,
      aiTopMove: 0.36,
      aiTop5Move: 0.64,
    },
    white: {
      numMoves: 9,
      accuracy: 68.2,
      meanPtLoss: 2.1,
      aiTopMove: 0.28,
      aiTop5Move: 0.55,
    },
  },
  moveEntries: [],
  movesInFilter: 20,
};

describe('GameReportKatrainView', () => {
  it('renders Traditional Chinese KaTrain-style summary', () => {
    const text = getGameReportText('zh-TW');
    const html = renderToStaticMarkup(
      <GameReportKatrainView
        text={text}
        report={emptyReport}
        phaseFilter="all"
        phaseCounts={{
          all: { analyzed: 20, total: 20 },
          opening: { analyzed: 5, total: 5 },
          middleGame: { analyzed: 10, total: 10 },
          endgame: { analyzed: 5, total: 5 },
        }}
        playerNames={{ black: '黑', white: '白' }}
        onPhaseChange={() => undefined}
        onBucketFilter={() => undefined}
        bucketFilter={null}
      />,
    );

    expect(html).toContain('data-game-report-katrain="true"');
    expect(html).toContain('關鍵數據');
    expect(html).toContain('準確度評分');
    expect(html).toContain('平均損失目數');
    expect(html).toContain('全局');
    expect(html).toContain('開局');
    expect(html).toContain('中盤');
    expect(html).toContain('終盤');
    expect(html).toContain('目數損失');
    expect(html).toContain('72.5');
  });
});
