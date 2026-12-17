import { scanActivity } from '../parser/index.js';
import { summarizeWeek, startOfWeek, IDLE_GAP_MS, type DayActivity } from '../state/activeTime.js';
import { theme } from '../ui/theme.js';
import { visualWidth } from '../ui/duo.js';
import { formatCompactTokens } from './statusLine.js';

const MIN_MS_FOR_RATE = 10 * 60_000; // 짧은 표본의 시간당 값은 과장됨
const BAR_MAX = 12;
const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export function formatDuration(ms: number): string {
  const total = Math.round(ms / 60_000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

function summaryLine(label: string, activeMs: number, tokens: number): string {
  const parts = [formatDuration(activeMs), `${formatCompactTokens(tokens)} 토큰`];
  if (activeMs >= MIN_MS_FOR_RATE) {
    parts.push(`시간당 ${formatCompactTokens(Math.round(tokens / (activeMs / 3_600_000)))}`);
  }
  return `${theme.bold(label)}  ${parts.join(theme.dim('  ·  '))}`;
}

export function renderTime(days: DayActivity[]): string {
  const lines = [theme.bold('⏱  Claude와 함께한 시간'), ''];
  const tokens = days.reduce((s, d) => s + d.tokens, 0);
  const activeMs = days.reduce((s, d) => s + d.activeMs, 0);
  const today = days[days.length - 1];
  if (!today || (tokens === 0 && activeMs === 0)) {
    return [...lines, theme.dim('이번 주는 아직 함께한 기록이 없어요. 천천히 오세요.')].join('\n');
  }

  lines.push(summaryLine('오늘   ', today.activeMs, today.tokens));
  lines.push(summaryLine('이번 주', activeMs, tokens), '');

  const longest = Math.max(...days.map((d) => d.activeMs), 1);
  const labels = days.map((d) => formatDuration(d.activeMs));
  const labelWidth = Math.max(...labels.map(visualWidth));
  days.forEach((d, i) => {
    const filled = Math.round((d.activeMs / longest) * BAR_MAX);
    const bar = '█'.repeat(filled) + ' '.repeat(BAR_MAX - filled);
    const label = labels[i]!;
    const pad = ' '.repeat(labelWidth - visualWidth(label));
    lines.push(`  ${WEEKDAYS[i]}  ${theme.success(bar)}  ${label}${pad}  ${theme.dim(formatCompactTokens(d.tokens))}`);
  });

  lines.push('', theme.dim(`Claude Code 기록 기준 추정치예요. ${IDLE_GAP_MS / 60_000}분 넘게 조용하면 쉰 것으로 봐요.`));
  return lines.join('\n');
}

export async function timeCommand(opts: { json?: boolean } = {}): Promise<void> {
  const now = new Date();
  // 주 시작 직전 엔트리가 있어야 자정 걸친 구간을 계산
  const points = await scanActivity(startOfWeek(now).getTime() - IDLE_GAP_MS);
  const days = summarizeWeek(points, now);
  if (opts.json) {
    const out = days.map((d) => ({ date: d.date, activeMinutes: Math.round(d.activeMs / 60_000), tokens: d.tokens }));
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  console.log(renderTime(days));
}
