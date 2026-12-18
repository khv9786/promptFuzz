import { describe, it, expect } from 'vitest';
import { summarizeBreakdown, type UsageEntry } from '../src/state/breakdown.js';
import { renderBreakdown } from '../src/commands/breakdown.js';
import { visualWidth } from '../src/ui/duo.js';

const entry = (over: Partial<UsageEntry> = {}): UsageEntry => ({
  tokens: 100,
  projectDir: 'C--work-app',
  cwd: 'C:\\work\\app',
  model: 'claude-sonnet-5-5',
  isSubagent: false,
  ...over,
});

describe('summarizeBreakdown', () => {
  it('프로젝트·모델·서브에이전트 비중을 합산한다', () => {
    const b = summarizeBreakdown([
      entry({ tokens: 300 }),
      entry({ tokens: 100, model: 'claude-haiku-5-5', isSubagent: true }),
    ]);
    expect(b.total).toBe(400);
    expect(b.projects).toEqual([{ name: 'app', tokens: 400, percent: 100 }]);
    expect(b.models.map((m) => [m.name, m.percent])).toEqual([['Sonnet', 75], ['Haiku', 25]]);
    expect(b.subagentPercent).toBe(25);
  });

  it('하위 폴더로 이동해도 시작 폴더 이름으로 묶는다', () => {
    const b = summarizeBreakdown([entry({ cwd: 'C:\\work\\app\\src\\ui' })]);
    expect(b.projects[0]!.name).toBe('app');
  });

  it('topN 밖의 프로젝트는 "그 외"로 합친다', () => {
    const b = summarizeBreakdown(
      [3, 2, 1].map((n) => entry({ tokens: n, projectDir: `p${n}`, cwd: null })),
      1,
    );
    expect(b.projects.map((p) => p.name)).toEqual(['p3']);
    expect(b.others).toMatchObject({ count: 2, tokens: 3 });
  });
});

describe('renderBreakdown', () => {
  it('긴 한글 프로젝트 이름도 80컬럼을 넘지 않는다', () => {
    const name = '아주긴프로젝트이름'.repeat(8);
    const out = renderBreakdown(summarizeBreakdown([entry({ cwd: `C:\\${name}`, tokens: 12_345_678 })]));
    for (const line of out.split('\n')) expect(visualWidth(line)).toBeLessThanOrEqual(80);
  });

  it('기록이 없으면 안내만 한다', () => {
    expect(renderBreakdown(summarizeBreakdown([]))).toContain('아직 자란 기록이 없어요');
  });
});
