import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MobileAnalysisDock } from '../src/components/layout/MobileAnalysisDock';

const baseControls = {
  analysisShowChildren: true,
  analysisShowEval: true,
  analysisShowHints: true,
  analysisShowPolicy: false,
  analysisShowOwnership: false,
  analysisShowSwing: false,
};

describe('MobileAnalysisDock', () => {
  it('在棋盤下方顯示勝率條、目差、計算次數與快捷按鈕', () => {
    const html = renderToStaticMarkup(
      <MobileAnalysisDock
        isAnalysisMode={true}
        toggleAnalysisMode={() => undefined}
        onAiMove={() => undefined}
        analysisControls={baseControls}
        updateControls={() => undefined}
        winRate={0.625}
        scoreLead={2.4}
        pointsLost={0.8}
        rootVisits={150}
        engineDot="bg-emerald-500"
        engineStatus="ready"
        engineError={null}
        pinnedCandidateKey={null}
        onPinCandidate={() => undefined}
        moveNumber={15}
        canNavigateBack={true}
        canNavigateForward={false}
        onNavigateStart={() => undefined}
        onNavigateBack={() => undefined}
        onNavigateForward={() => undefined}
        onNavigateEnd={() => undefined}
      />,
    );

    expect(html).toContain('data-mobile-analysis-dock="true"');
    expect(html).toContain('data-mobile-move-nav="true"');
    expect(html).toContain('data-mobile-prev-move="true"');
    expect(html).toContain('data-mobile-next-move="true"');
    expect(html).toContain('前一手');
    expect(html).toContain('下一手');
    expect(html).toContain('第 15 手');
    expect(html).toContain('data-mobile-winrate-bar="true"');
    expect(html).not.toContain('data-mobile-live-graph="true"');
    expect(html).not.toContain('data-mobile-graph-toggle="true"');
    expect(html).toContain('黑 62.5%');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('150 計算');
    expect(html).toContain('停止分析');
    expect(html).toContain('AI 走一步');
    expect(html).toContain('選點');
    expect(html).toContain('領地');
    expect(html).toContain('策略');
    expect(html).not.toContain('aria-label="開啟設定抽屜"');
  });

  it('尚未分析時顯示待命與 AI 分析按鈕', () => {
    const html = renderToStaticMarkup(
      <MobileAnalysisDock
        isAnalysisMode={false}
        toggleAnalysisMode={() => undefined}
        onAiMove={() => undefined}
        analysisControls={baseControls}
        updateControls={() => undefined}
        winRate={null}
        scoreLead={null}
        pointsLost={null}
        rootVisits={null}
        engineDot="bg-zinc-500"
        engineStatus="idle"
        engineError={null}
        pinnedCandidateKey={null}
        onPinCandidate={() => undefined}
      />,
    );

    expect(html).toContain('黑 --%');
    expect(html).toContain('目差 --');
    expect(html).toContain('待命');
    expect(html).toContain('AI 分析');
  });
});
