/** 토큰 사용 내역 집계 (순수 함수, 저장 없음). */

export interface UsageEntry {
  tokens: number;
  projectDir: string;
  cwd: string | null;
  model: string | null;
  isSubagent: boolean;
}

export interface Share {
  name: string;
  tokens: number;
  percent: number;
}

export interface Breakdown {
  total: number;
  projects: Share[];
  /** topN에 못 든 프로젝트 합계. 없으면 null. */
  others: (Share & { count: number }) | null;
  models: Share[];
  subagentPercent: number;
}

const FAMILIES = ['Fable', 'Opus', 'Sonnet', 'Haiku'];

function modelName(model: string | null): string {
  if (!model) return '기타';
  return FAMILIES.find((f) => model.toLowerCase().includes(f.toLowerCase())) ?? model;
}

// 로그 폴더명 = 시작 경로의 영숫자 외 문자를 '-'로 바꾼 값. 하위 폴더로 이동한 cwd는 상위로 거슬러 맞춤
function projectName(projectDir: string, cwds: Set<string>): string {
  for (const cwd of cwds) {
    const parts = cwd.split(/[\\/]/);
    for (let n = parts.length; n > 0; n--) {
      if (parts.slice(0, n).join('/').replace(/[^a-zA-Z0-9]/g, '-') === projectDir) {
        return parts[n - 1] || projectDir;
      }
    }
  }
  const shortest = [...cwds].sort((a, b) => a.length - b.length)[0];
  return shortest?.split(/[\\/]/).filter(Boolean).pop() ?? projectDir;
}

export function summarizeBreakdown(entries: UsageEntry[], topN = 5): Breakdown {
  const projects = new Map<string, { tokens: number; cwds: Set<string> }>();
  const models = new Map<string, number>();
  let total = 0;
  let subagent = 0;

  for (const e of entries) {
    total += e.tokens;
    if (e.isSubagent) subagent += e.tokens;
    const project = projects.get(e.projectDir) ?? { tokens: 0, cwds: new Set<string>() };
    project.tokens += e.tokens;
    if (e.cwd) project.cwds.add(e.cwd);
    projects.set(e.projectDir, project);
    const model = modelName(e.model);
    models.set(model, (models.get(model) ?? 0) + e.tokens);
  }

  const percent = (n: number): number => (total > 0 ? Math.round((n / total) * 100) : 0);
  const share = (name: string, tokens: number): Share => ({ name, tokens, percent: percent(tokens) });

  const sorted = [...projects].sort((a, b) => b[1].tokens - a[1].tokens);
  const rest = sorted.slice(topN);
  const restTokens = rest.reduce((s, [, p]) => s + p.tokens, 0);

  return {
    total,
    projects: sorted.slice(0, topN).map(([dir, p]) => share(projectName(dir, p.cwds), p.tokens)),
    others: rest.length > 0 ? { ...share('그 외', restTokens), count: rest.length } : null,
    models: [...models].sort((a, b) => b[1] - a[1]).map(([name, tokens]) => share(name, tokens)),
    subagentPercent: percent(subagent),
  };
}
