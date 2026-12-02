import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('desktop sidebar panel tabs', () => {
  const source = () => readFileSync('src/components/dashboard/DesktopDashboard.tsx', 'utf8');

  it('exposes info / tree / analysis as first-class sidebar tabs', () => {
    const text = source();
    const start = text.indexOf('role="tablist"');
    const tabs = text.slice(start, text.indexOf('drawer-close', start));

    expect(tabs).toContain('data-sidebar-tab="info"');
    expect(tabs).toContain('data-sidebar-tab="tree"');
    expect(tabs).toContain('data-sidebar-tab="analysis"');
    expect(tabs).toContain("{isZh ? '信息' : 'Info'}");
    expect(tabs).toContain("{isZh ? '變化樹' : 'Tree'}");
    expect(tabs).toContain("{isZh ? '分析' : 'Analysis'}");
  });

  it('keeps selected state tied to sidebarPanel for styling and a11y', () => {
    const text = source();
    const start = text.indexOf('role="tablist"');
    const tabs = text.slice(start, text.indexOf('drawer-close', start));

    for (const value of ['info', 'tree', 'analysis']) {
      expect(tabs).toContain(`sidebarPanel === '${value}' ? ' active' : ''`);
      expect(tabs).toContain(`aria-selected={sidebarPanel === '${value}'}`);
    }
  });

  it('moves Play / Review workspace toggle onto the board playactions rail', () => {
    const text = source();
    const start = text.indexOf('className="mode-toggle"');
    const toggle = text.slice(start, text.indexOf('</div>', start + 80) + 6);

    expect(toggle).toContain("aria-pressed={mode === 'play'}");
    expect(toggle).toContain("aria-pressed={mode === 'analyze'}");
    expect(toggle).toContain("{isZh ? '對弈' : 'Play'}");
    expect(toggle).toContain("{isZh ? '覆盤' : 'Review'}");
  });
});
