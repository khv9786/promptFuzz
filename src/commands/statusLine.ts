import { createInterface } from 'node:readline/promises';
import { theme } from '../ui/theme.js';
import type { StageInfo } from '../types/index.js';
import { visualWidth } from '../ui/duo.js';
import type { CompactHint } from '../state/compactHint.js';
import {
  readSettings,
  writeSettings,
  backupSettings,
  PROMPTFUZZ_STATUSLINE_COMMAND,
  type ClaudeSettings,
  type StatusLineConfig,
} from '../hooks/manager.js';

// 정의는 hooks/manager(reset·uninstall도 사용). 기존 import 경로 호환용 재노출.
export { PROMPTFUZZ_STATUSLINE_COMMAND };

/**
 * 누적 토큰을 상태바용으로 압축한다.
 * 예: 3_250_000 → "3.3M", 175_000 → "175K", 0 → "0".
 */
export function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

export interface FiveHourUsage {
  usedPercent: number;
  /** 리셋까지 남은 ms. 모르면 null */
  resetsInMs: number | null;
}

/** 리셋까지 남은 시간. 예: "4h30m", "45m", "곧 리셋". */
export function formatResetIn(ms: number): string {
  if (ms < 60_000) return '곧 리셋';
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m`;
}

/**
 * Claude Code 상태바(statusLine)용 한 줄 문자열. 평문(ANSI 색 없음).
 * columns에 맞는 가장 풍부한 버전 선택. 생략 순서: 세션 → 오늘 → 리셋 시간 → 컨텍스트 → 브랜치 → 단계명.
 *
 *   최상: PromptFuzz 🧔 \WWW/ 고슴도치 28.8M · 📅 120K · 💬 45K · 🔋 65% · ⏳ 8% (4h30m) · 🪒
 *   최소: PromptFuzz 🧔 \WWW/ 28.8M · 🪒
 *
 * 아이콘: 🧔 수염(면도 이후) · 📅 오늘 · 💬 세션 · 🔋 남은 컨텍스트 · ⏳ 5시간 사용률.
 * 이름은 모든 버전에 유지, 🪒는 ③ 북슬북슬 이상에서 유지.
 * columns 없음/NaN/0이면 최상위 버전.
 */
export function formatStatusLine(
  cumulativeTokens: number,
  stage: StageInfo,
  columns?: number,
  gitBranch?: string | null,
  todayTokens?: number,
  sessionTokens?: number | null,
  contextRemainingPercent?: number | null,
  fiveHour?: FiveHourUsage | null,
  compactHint?: CompactHint,
): string {
  const hasShave = stage.id === 'bushy' || stage.id === 'rugged' || stage.id === 'hermit';
  const tokens = formatCompactTokens(cumulativeTokens);
  const name = gitBranch ? `PromptFuzz[${gitBranch}]` : 'PromptFuzz';

  const build = (head: string, extras: string[] = []): string =>
    [`${head} ${tokens}`, ...extras, ...(hasShave ? ['🪒'] : [])].join(' · ');

  // 0/null은 노이즈라 생략
  const today = todayTokens ? [`📅 ${formatCompactTokens(todayTokens)}`] : [];
  const session = sessionTokens ? [`💬 ${formatCompactTokens(sessionTokens)}`] : [];
  const context = typeof contextRemainingPercent === 'number'
    ? [`🔋 ${Math.round(contextRemainingPercent)}%`]
    : [];

  // 5시간 사용률: 폭이 모자라면 리셋 시간부터 먼저 생략
  const fhShort = fiveHour ? [`⏳ ${Math.round(fiveHour.usedPercent)}%`] : [];
  const fhFull = fiveHour
    ? [fiveHour.resetsInMs === null ? fhShort[0] : `${fhShort[0]} (${formatResetIn(fiveHour.resetsInMs)})`]
    : [];

  // compact 안내: 나머지 항목이 줄어도 마지막까지 남김
  const hintShort = compactHint ? ['🧴 /compact'] : [];
  const hintFull = compactHint === 'rest'
    ? ['🧴 쉬기 전 /compact 어때요?']
    : compactHint === 'weight' ? ['🧴 /compact 어때요?'] : [];

  const head = `${name} 🧔 ${stage.beardArt} ${stage.nameKr}`;
  const richest = build(head, [...today, ...session, ...context, ...fhFull, ...hintFull]);
  if (typeof columns !== 'number' || !Number.isFinite(columns) || columns <= 0) return richest;

  const candidates = [
    richest,
    build(head, [...today, ...context, ...fhFull, ...hintFull]),
    build(head, [...today, ...context, ...fhShort, ...hintFull]),
    build(head, [...context, ...fhShort, ...hintFull]),
    build(head, [...context, ...fhShort, ...hintShort]),
    build(head, [...context, ...hintShort]),
    build(head, hintShort),
    build(`PromptFuzz 🧔 ${stage.beardArt} ${stage.nameKr}`, hintShort),
    build(head, context),
    build(head),
    build(`PromptFuzz 🧔 ${stage.beardArt} ${stage.nameKr}`),
  ];
  return candidates.find((c) => visualWidth(c) <= columns) ?? build(`PromptFuzz 🧔 ${stage.beardArt}`);
}

// ── statusline install/uninstall 명령 ──────────────────────────────────

// refreshInterval: statusLine은 리사이즈 이벤트로는 재호출되지 않는다(메시지/모드 변경만).
// 2초마다 재실행해 터미널 폭 변화 후 COLUMNS가 갱신되도록 한다 (반응형 줄바꿈의 전제).
const OUR_STATUSLINE: StatusLineConfig = {
  type: 'command',
  command: PROMPTFUZZ_STATUSLINE_COMMAND,
  padding: 0,
  refreshInterval: 2,
};

export type StatusLineKind = 'none' | 'ours' | 'other';

/** 현재 settings의 statusLine이 어떤 종류인지 분류 (순수 함수). */
export function classifyStatusLine(settings: ClaudeSettings): StatusLineKind {
  const sl = settings.statusLine;
  if (!sl || typeof sl !== 'object') return 'none';
  if (sl.command === PROMPTFUZZ_STATUSLINE_COMMAND) return 'ours';
  return 'other';
}

export interface StatuslineOptions {
  yes?: boolean;
  isTTY?: boolean;
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
}

async function readSettingsOrReport(output: NodeJS.WritableStream): Promise<ClaudeSettings | null> {
  try {
    return await readSettings();
  } catch (err) {
    output.write(theme.danger((err as Error).message) + '\n');
    process.exitCode = 1;
    return null;
  }
}

export async function statuslineInstall(opts: StatuslineOptions = {}): Promise<void> {
  const output = opts.output ?? process.stdout;
  const input = opts.input ?? process.stdin;
  const isTTY = opts.isTTY ?? Boolean((process.stdin as NodeJS.ReadStream).isTTY);

  const settings = await readSettingsOrReport(output);
  if (!settings) return;
  const kind = classifyStatusLine(settings);

  if (kind === 'ours') {
    // 우리 것이지만 옵션이 옛 버전(refreshInterval 누락 등)이면 최신으로 갱신.
    // command가 같아 손상 위험 없으므로 백업 없이 덮어써도 안전.
    const cur = settings.statusLine;
    const upToDate = cur?.refreshInterval === OUR_STATUSLINE.refreshInterval && cur?.padding === OUR_STATUSLINE.padding;
    if (upToDate) {
      output.write(theme.success('✓ 이미 PromptFuzz 상태바가 최신 설정이에요.') + '\n');
      return;
    }
    await writeSettings({ ...settings, statusLine: { ...OUR_STATUSLINE } });
    output.write(theme.success('✓ PromptFuzz 상태바를 최신으로 갱신했어요.') + '\n');
    output.write(theme.dim('  터미널 너비가 바뀌면 자동으로 맞춰집니다 (2초 주기 새로고침).') + '\n');
    return;
  }

  if (kind === 'other') {
    // 비파괴: 남의 statusLine은 확인 없이 안 덮어씀.
    const existing = settings.statusLine?.command ?? '(알 수 없음)';
    if (!isTTY && !opts.yes) {
      output.write('이미 다른 statusLine 설정이 있습니다.\n');
      output.write('덮어쓰려면 --yes를 사용하세요 (기존 설정은 백업됩니다).\n');
      process.exitCode = 1;
      return;
    }
    if (isTTY && !opts.yes) {
      output.write('\n' + theme.warning('⚠️ 이미 statusLine 설정이 있습니다:') + '\n\n');
      output.write(`  command: ${existing}\n\n`);
      output.write('PromptFuzz 수염으로 덮어쓰시겠어요?\n');
      output.write(theme.dim('기존 설정은 ~/.claude/settings.json.promptfuzz.bak에 백업됩니다.') + ' [y/N]: ');
      const rl = createInterface({ input, output });
      let answer: string;
      try {
        answer = (await rl.question('')).trim().toLowerCase();
      } finally {
        rl.close();
      }
      if (answer !== 'y' && answer !== 'yes') {
        output.write('취소되었습니다.\n');
        return;
      }
    }
    // 덮어쓰기 전 백업.
    await backupSettings();
  }

  await writeSettings({ ...settings, statusLine: { ...OUR_STATUSLINE } });

  output.write(theme.success('✓ Claude Code 상태바에 수염을 추가했습니다.') + '\n');
  output.write(theme.dim('  Claude Code를 재시작하면 하단에 표시됩니다:') + '\n\n');
  output.write('  PromptFuzz 🧔 \\www/ 따갑따갑 3.2M · 🪒\n');
}

export async function statuslineUninstall(opts: StatuslineOptions = {}): Promise<void> {
  const output = opts.output ?? process.stdout;
  const settings = await readSettingsOrReport(output);
  if (!settings) return;
  const kind = classifyStatusLine(settings);

  if (kind === 'none') {
    output.write('설정된 statusLine이 없습니다.\n');
    return;
  }
  if (kind === 'other') {
    output.write('PromptFuzz statusLine이 아닙니다. 건드리지 않았어요.\n');
    return;
  }

  // 우리 것 → 백업 후 제거.
  await backupSettings();
  const next: ClaudeSettings = { ...settings };
  delete next.statusLine;
  await writeSettings(next);

  output.write(theme.success('✓ 상태바에서 PromptFuzz 수염을 제거했습니다.') + '\n');
}

export async function statuslineShow(opts: StatuslineOptions = {}): Promise<void> {
  const output = opts.output ?? process.stdout;
  const settings = await readSettingsOrReport(output);
  if (!settings) return;
  const kind = classifyStatusLine(settings);

  if (kind === 'ours') {
    output.write(`현재 statusLine: ${PROMPTFUZZ_STATUSLINE_COMMAND} (PromptFuzz)\n`);
  } else if (kind === 'other') {
    output.write(`현재 statusLine: ${settings.statusLine?.command ?? '(알 수 없음)'} (PromptFuzz 아님)\n`);
  } else {
    output.write('현재 statusLine: 설정되지 않음\n');
  }
  output.write('\n' + theme.dim('설치: ') + theme.info('promptfuzz statusline install') + '\n');
}
