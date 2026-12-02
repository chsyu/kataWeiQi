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
  it('wires ActionBar / StatusBar / scrollable analysis below a top-aligned board', () => {
    const layout = readFileSync('src/components/Layout.tsx', 'utf8');
    const css = readFileSync('src/index.css', 'utf8');

    expect(layout).toContain('BoardActionBar');
    expect(layout).toContain('BoardStatusBar');
    expect(layout).toContain('AnalysisSummaryBar');
    expect(layout).toContain('mobile-board-below');
    expect(layout).toContain('mobile-board-canvas--play');
    expect(layout).toContain('[analysisSummaryOpen, setAnalysisSummaryOpen] = useState(true)');
    expect(layout).not.toMatch(/import \{[^}]*MobileMatchStrip/);
    expect(layout).not.toMatch(/import \{[^}]*MobileAnalysisDock/);
    expect(layout).not.toMatch(/import \{[^}]*BottomControlBar/);
    expect(css).toContain('.mobile-board-shell--chrome > .mobile-board-canvas--play');
    expect(css).toContain('.mobile-board-shell--chrome > .mobile-board-below');
  });

  it('keeps Pass / Score / Analysis / Edit on the action bar', () => {
    const idle = renderToStaticMarkup(
      <BoardActionBar
        scoringMode={false}
        isEditMode={false}
        isAnalysisMode={false}
        analysisSummaryOpen={false}
        analysisControls={baseControls}
        canUndo
        canResign
        isGameInProgress={false}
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

    expect(idle).toContain('data-board-action-bar="true"');
    expect(idle).toContain('data-board-action="analysis"');
    expect(idle).toContain('停著');
    expect(idle).not.toContain('認輸');
    expect(idle).not.toContain('悔棋');
    expect(idle).toContain('點目');
    expect(idle).toContain('分析');
    expect(idle).toContain('編輯');
  });

  it('shows Undo / Resign only while a game is in progress', () => {
    const html = renderToStaticMarkup(
      <BoardActionBar
        scoringMode={false}
        isEditMode={false}
        isAnalysisMode={false}
        analysisSummaryOpen={false}
        analysisControls={baseControls}
        canUndo
        canResign
        isGameInProgress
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

    expect(html).toContain('data-board-action="undo"');
    expect(html).toContain('data-board-action="resign"');
    expect(html).toContain('悔棋');
    expect(html).toContain('認輸');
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

  it('shows win rate, AI controls and suggested-move slot when open', () => {
    const closed = renderToStaticMarkup(
      <AnalysisSummaryBar
        open={false}
        isAnalysisMode={false}
        toggleAnalysisMode={() => undefined}
        onAiMove={() => undefined}
        analysisControls={baseControls}
        updateControls={() => undefined}
        winRate={0.55}
        scoreLead={1.5}
        pointsLost={null}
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
        isAnalysisMode
        toggleAnalysisMode={() => undefined}
        onAiMove={() => undefined}
        analysisControls={baseControls}
        updateControls={() => undefined}
        winRate={0.55}
        scoreLead={1.5}
        pointsLost={0.8}
        rootVisits={120}
        engineDot="#22c55e"
        engineStatus="ready"
        engineError={null}
        pinnedCandidateKey={null}
        onPinCandidate={() => undefined}
      />,
    );
    expect(open).toContain('data-analysis-summary-bar="true"');
    expect(open).toContain('data-analysis-controls="true"');
    expect(open).toContain('黑 55.0%');
    expect(open).toContain('停止分析');
    expect(open).toContain('AI 走一步');
    expect(open).toContain('選點');
    expect(open).toContain('領地');
    expect(open).toContain('策略');
  });
});

