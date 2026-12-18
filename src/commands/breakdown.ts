import type { Breakdown, Share } from '../state/breakdown.js';
import { theme } from '../ui/theme.js';
import { visualWidth } from '../ui/duo.js';
import { formatCompactTokens } from './statusLine.js';

const MAX_NAME_WIDTH = 30;

function fit(name: string): string {
  if (visualWidth(name) <= MAX_NAME_WIDTH) return name;
  let out = '';
  for (const ch of name) {
    if (visualWidth(out + ch) > MAX_NAME_WIDTH - 2) break;
    out += ch;
  }
  return `${out}..`;
}

export function renderBreakdown(b: Breakdown): string {
  const lines = [theme.bold('🔍 이번 주 수염이 자란 곳'), ''];
  if (b.total === 0) {
    return [...lines, theme.dim('이번 주는 아직 자란 기록이 없어요.')].join('\n');
  }

  const rows: Share[] = b.projects.map((p) => ({ ...p, name: fit(p.name) }));
  if (b.others) rows.push({ ...b.others, name: `그 외 ${b.others.count}개` });
  const width = Math.max(...rows.map((r) => visualWidth(r.name)));
  for (const r of rows) {
    const pad = ' '.repeat(width - visualWidth(r.name));
    const tokens = formatCompactTokens(r.tokens).padStart(7);
    lines.push(`  ${r.name}${pad}  ${tokens}  ${theme.dim(`${r.percent}%`.padStart(4))}`);
  }

  lines.push('', `  ${b.models.map((m) => `${m.name} ${m.percent}%`).join(' · ')}`);
  lines.push(`  서브에이전트 비중 ${b.subagentPercent}%`);
  lines.push('', theme.dim('남아 있는 Claude Code 기록 기준이에요.'));
  return lines.join('\n');
}
