import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AnalysisSummaryBar } from '../src/components/layout/AnalysisSummaryBar';
import { BoardActionBar } from '../src/components/layout/BoardActionBar';
import { BoardStatusBar } from '../src/components/layout/BoardStatusBar';

const baseControls = {
  analysisShowChildren: true,
  analysisShowEval: true,
  analysisShowHints: false,
  analysisShowPolicy: false,
  analysisShowOwnership: false,
  analysisShowSwing: false,
};

describe('board page chrome', () => {
  it('wires ActionBar / StatusBar / optional AnalysisSummary into the mobile shell', () => {
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');

    expect(layout).toContain('BoardActionBar');
    expect(layout).toContain('BoardStatusBar');
    expect(layout).toContain('AnalysisSummaryBar');
    expect(layout).not.toMatch(/import \{[^}]*MobileMatchStrip/);
    expect(layout).not.toMatch(/import \{[^}]*MobileAnalysisDock/);
    expect(layout).not.toMatch(/import \{[^}]*BottomControlBar/);
    expect(layout).not.toContain('<MobileMatchStrip');
    expect(layout).not.toContain('<MobileAnalysisDock');
    expect(layout).not.toContain('<BottomControlBar');
    expect(layout).toContain('analysisSummaryOpen');
  });

  it('keeps Pass / Resign / Score / Analysis / Edit on the action bar', () => {
    const html = renderToStaticMarkup(
      <BoardActionBar
        scoringMode={false}
        isEditMode={false}
        isAnalysisMode={false}
        analysisSummaryOpen={false}
        analysisControls={baseControls}
        canUndo
        canResign
        engineOpponent={null}
        onPass={() => undefined}
        onResign={() => undefined}
        onToggleScore={() => undefined}
        onToggleAnalysisSummary={() => undefined}
        onToggleEdit={() => undefined}
        onAiMove={() => undefined}
        onUndo={() => undefined}
        onStartNewGame={() => undefined}
        onRotateBoard={() => undefined}
        updateControls={() => undefined}
      />,
    );

    expect(html).toContain('data-board-action-bar="true"');
    expect(html).toContain('data-board-action="analysis"');
    expect(html).toContain('停著');
    expect(html).toContain('認輸');
    expect(html).toContain('點目');
    expect(html).toContain('分析');
    expect(html).toContain('編輯');
  });

  it('shows black / move nav / white captures once in the status bar', () => {
    const html = renderToStaticMarkup(
      <BoardStatusBar
        currentPlayer="black"
        blackName="黑方"
        whiteName="白方"
        capturedBlack={2}
        capturedWhite={1}
        currentMoveNumber={12}
        totalMovesInCurrentLine={40}
        canNavigateBack
        canNavigateForward
        onNavigateBack={() => undefined}
        onNavigateForward={() => undefined}
      />,
    );

    expect(html).toContain('data-board-status-bar="true"');
    expect(html).toContain('12/40');
    expect(html).toContain('1 提子');
    expect(html).toContain('2 提子');
  });

  it('hides the analysis summary until opened', () => {
    const closed = renderToStaticMarkup(
      <AnalysisSummaryBar
        open={false}
        isAnalysisMode={false}
        winRate={0.55}
        scoreLead={1.5}
        rootVisits={120}
        engineDot="#22c55e"
        engineStatus="ready"
        engineError={null}
        pinnedCandidateKey={null}
        onPinCandidate={() => undefined}
      />,
    );
    expect(closed).toBe('');

    const open = renderToStaticMarkup(
      <AnalysisSummaryBar
        open
        isAnalysisMode={false}
        winRate={0.55}
        scoreLead={1.5}
        rootVisits={120}
        engineDot="#22c55e"
        engineStatus="ready"
        engineError={null}
        pinnedCandidateKey={null}
        onPinCandidate={() => undefined}
      />,
    );
    expect(open).toContain('data-analysis-summary-bar="true"');
    expect(open).toContain('黑 55.0%');
  });
});
