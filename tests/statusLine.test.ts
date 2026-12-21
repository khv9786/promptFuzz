import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { PromptFuzzState } from '../src/types/index.js';

// storage/parser를 목킹해 --line이 순수 읽기(tick/스캔/저장 없음)임을 검증.
const hoisted = vi.hoisted(() => ({
  state: { current: null as PromptFuzzState | null },
}));

vi.mock('../src/state/storage.js', () => ({
  ensureDir: vi.fn(async () => {}),
  withStateLock: vi.fn(async (fn: () => Promise<unknown>) => fn()),
  loadState: vi.fn(async () => hoisted.state.current!),
  saveState: vi.fn(async (s: PromptFuzzState) => {
    hoisted.state.current = s;
  }),
  PROMPTFUZZ_DIR: '',
  STATE_FILE: '',
}));

vi.mock('../src/parser/index.js', () => ({
  scanAllSessions: vi.fn(async () => ({
    totalDelta: { inputTokens: 0, outputTokens: 0, total: 0 },
    byDay: {},
    bySession: {},
    updatedOffsets: {},
    updatedTails: {},
  })),
  CLAUDE_PROJECTS_DIR: '/__nonexistent_for_test__',
}));

// 실제 git 의존 없이 결정론적으로 테스트하기 위해 목킹.
const gitHoisted = vi.hoisted(() => ({ label: null as string | null }));
vi.mock('../src/state/git.js', () => ({
  getGitBranchLabel: vi.fn(() => gitHoisted.label),
}));

// 목킹 선언 후 import
import { formatCompactTokens, formatStatusLine, formatResetIn } from '../src/commands/statusLine.js';
import { visualWidth } from '../src/ui/duo.js';
import { getStage } from '../src/state/stages.js';
import { getLocalDateString } from '../src/state/dailyLog.js';
import { statusCommand } from '../src/commands/status.js';
import * as storage from '../src/state/storage.js';
import * as parser from '../src/parser/index.js';
import { getGitBranchLabel } from '../src/state/git.js';

function baseState(overrides: Partial<PromptFuzzState> = {}): PromptFuzzState {
  return {
    version: '1.0',
    installedAt: '2026-05-28T00:00:00Z',
    cumulativeTokens: 0,
    lastJsonlOffset: {},
    currentStage: 'smooth',
    shaveHistory: [],
    stretchCardsShown: [],
    onboardingShaveDone: true,
    thresholdProfile: 'medium',
    dailyLog: {},
    statusViewCount: 0,
    quietHours: null,
    currentSession: null,
    ...overrides,
  };
}

describe('formatCompactTokens', () => {
  it('0은 그대로', () => {
    expect(formatCompactTokens(0)).toBe('0');
  });
  it('천 미만은 숫자 그대로', () => {
    expect(formatCompactTokens(999)).toBe('999');
  });
  it('천 단위는 K', () => {
    expect(formatCompactTokens(50_000)).toBe('50K');
    expect(formatCompactTokens(175_000)).toBe('175K');
    expect(formatCompactTokens(900_000)).toBe('900K');
  });
  it('백만 단위는 M (소수점 1자리)', () => {
    expect(formatCompactTokens(1_000_000)).toBe('1.0M');
    expect(formatCompactTokens(6_500_000)).toBe('6.5M');
    expect(formatCompactTokens(35_700_000)).toBe('35.7M');
  });
});

describe('formatStatusLine', () => {
  it('수염 단계·누적 토큰·🪒는 상태바에 넣지 않는다', () => {
    const s = getStage('hermit');
    const line = formatStatusLine(28_800_000, s, undefined, 'main');
    expect(line).toBe('PromptFuzz[main]');
    for (const x of ['🧔', '🪒', '고슴도치', '28.8M', s.beardArt]) expect(line).not.toContain(x);
  });

  it('오늘·세션·컨텍스트를 아이콘으로 순서대로 붙인다', () => {
    const line = formatStatusLine(900_000, getStage('bushy'), undefined, undefined, 120_000, 45_000, 64.6);
    expect(line).toBe('PromptFuzz · 📅 120K · 💬 45K · 🔋 65%');
  });

  it('5시간 사용률은 컨텍스트 뒤에 리셋 시간과 함께 붙는다', () => {
    const fh = { usedPercent: 8.4, resetsInMs: (4 * 60 + 30) * 60_000 };
    const line = formatStatusLine(900_000, getStage('bushy'), undefined, undefined, 0, null, 65, fh);
    expect(line.endsWith('🔋 65% · ⏳ 8% (4h30m)')).toBe(true);
  });

  it('리셋 시각을 모르면 사용률만, 지났으면 "곧 리셋"', () => {
    const none = formatStatusLine(0, getStage('smooth'), undefined, null, 0, null, null, { usedPercent: 42, resetsInMs: null });
    expect(none.endsWith('⏳ 42%')).toBe(true);
    const past = formatStatusLine(0, getStage('smooth'), undefined, null, 0, null, null, { usedPercent: 42, resetsInMs: -5_000 });
    expect(past).toContain('⏳ 42% (곧 리셋)');
  });

  it('formatResetIn: 시간·분 형식', () => {
    expect(formatResetIn(45 * 60_000)).toBe('45m');
    expect(formatResetIn(65 * 60_000)).toBe('1h05m');
    expect(formatResetIn(30_000)).toBe('곧 리셋');
  });

  it('5시간 값이 없으면 ⏳를 붙이지 않는다', () => {
    expect(formatStatusLine(900_000, getStage('bushy'), undefined, undefined, 0, null, 65, null)).not.toContain('⏳');
  });

  it('폭이 모자라면 리셋 시간부터 생략하고 사용률은 유지한다', () => {
    const fh = { usedPercent: 8, resetsInMs: 3_600_000 };
    const full = formatStatusLine(28_800_000, getStage('hermit'), undefined, 'main', 0, null, 65, fh);
    const w = visualWidth(full);
    const narrow = formatStatusLine(28_800_000, getStage('hermit'), w - 1, 'main', 0, null, 65, fh);
    expect(narrow).toContain('⏳ 8%');
    expect(narrow).not.toContain('(1h00m)');
    expect(visualWidth(narrow)).toBeLessThanOrEqual(w - 1);
  });

  it('compact 안내: weight/rest 문구, 없으면 🧴 없음', () => {
    const s = getStage('bushy');
    expect(formatStatusLine(900_000, s, undefined, null, 0, null, 10, null, 'weight')).toContain('🧴 /compact 어때요?');
    expect(formatStatusLine(900_000, s, undefined, null, 0, null, 10, null, 'rest')).toContain('🧴 쉬기 전 /compact 어때요?');
    expect(formatStatusLine(900_000, s, undefined, null, 0, null, 10, null, null)).not.toContain('🧴');
  });

  it('compact 안내는 폭이 좁아져도 마지막까지 남고 80칸을 넘지 않는다', () => {
    const fh = { usedPercent: 8, resetsInMs: 3_600_000 };
    for (const cols of [80, 70, 60, 55]) {
      const line = formatStatusLine(28_800_000, getStage('hermit'), cols, 'main', 120_000, 45_000, 65, fh, 'rest');
      expect(line).toContain('🧴');
      expect(visualWidth(line)).toBeLessThanOrEqual(cols);
    }
  });

  it('0·null 값은 생략한다', () => {
    const line = formatStatusLine(900_000, getStage('bushy'), undefined, undefined, 0, null, null);
    for (const icon of ['📅', '💬', '🔋']) expect(line).not.toContain(icon);
  });

  it('gitBranch는 이름 뒤에 [branch]로 붙는다', () => {
    expect(formatStatusLine(0, getStage('smooth'), undefined, 'main')).toBe('PromptFuzz[main]');
    expect(formatStatusLine(0, getStage('smooth'), undefined, null)).not.toContain('[');
  });
});

describe('formatStatusLine 반응형 (COLUMNS 적응)', () => {
  const hermit = getStage('hermit');
  const line = (cols?: number) => formatStatusLine(28_800_000, hermit, cols, 'main', 120_000, 45_000, 65);

  // 단계별 폭은 visualWidth로 계산: 전부 / 세션 생략 / 컨텍스트만 / 이름+브랜치 / 이름만
  const w = (s: string) => visualWidth(s);
  const full = w(line(undefined));
  const noSession = w(formatStatusLine(28_800_000, hermit, undefined, 'main', 120_000, null, 65));
  const ctxOnly = w(formatStatusLine(28_800_000, hermit, undefined, 'main', 0, null, 65));
  const branchOnly = w('PromptFuzz[main]');
  it.each([
    { cols: full, has: ['💬', '📅', '🔋'], hasNot: [] },
    { cols: full - 1, has: ['📅', '🔋'], hasNot: ['💬'] },
    { cols: noSession - 1, has: ['🔋'], hasNot: ['💬', '📅'] },
    { cols: ctxOnly - 1, has: ['[main]'], hasNot: ['🔋'] },
    { cols: branchOnly - 1, has: ['PromptFuzz'], hasNot: ['[main]'] },
  ])('$cols칸', ({ cols, has, hasNot }) => {
    for (const s of has) expect(line(cols)).toContain(s);
    for (const s of hasNot) expect(line(cols)).not.toContain(s);
  });

  it('모든 폭에서 이름이 남는다', () => {
    for (const c of [80, 44, 30, 15, 9, undefined, NaN, 0]) {
      expect(line(c)).toContain('PromptFuzz');
    }
  });
});

describe('statusCommand({ line: true }) — 증분 스캔', () => {
  let logs: string[];
  let spy: ReturnType<typeof vi.spyOn>;
  let origColumns: string | undefined;
  let origIsTTY: boolean | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    logs = [];
    gitHoisted.label = null;
    // COLUMNS 격리: 반응형 출력이 실행 환경(터미널 폭)에 좌우되지 않게 풀버전으로 고정.
    origColumns = process.env.COLUMNS;
    delete process.env.COLUMNS;
    // stdin을 TTY로 고정해 readHookInput이 즉시 null을 반환하게 함
    // (아니면 hook JSON 없는 실제 stdin을 200ms 타임아웃까지 기다림).
    origIsTTY = process.stdin.isTTY;
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
    spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      logs.push(args.map((a) => String(a)).join(' '));
    });
  });
  afterEach(() => {
    spy.mockRestore();
    if (origColumns !== undefined) process.env.COLUMNS = origColumns;
    Object.defineProperty(process.stdin, 'isTTY', { value: origIsTTY, configurable: true });
  });

  it('한 줄만 출력한다', async () => {
    hoisted.state.current = baseState({ cumulativeTokens: 3_250_000, currentStage: 'rugged' });
    await statusCommand({ line: true });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('PromptFuzz');
    expect(logs[0]).not.toContain('따갑따갑');
  });

  it('git 브랜치가 있으면 이름 뒤에 표시된다', async () => {
    hoisted.state.current = baseState({ cumulativeTokens: 900_000, currentStage: 'bushy' });
    gitHoisted.label = 'feature-x';
    await statusCommand({ line: true });
    expect(getGitBranchLabel).toHaveBeenCalledWith(process.cwd());
    expect(logs[0]).toContain('PromptFuzz[feature-x]');
  });

  it('git 브랜치가 없으면(non-repo) 기존과 동일', async () => {
    hoisted.state.current = baseState({ cumulativeTokens: 900_000, currentStage: 'bushy' });
    gitHoisted.label = null;
    await statusCommand({ line: true });
    expect(logs[0]).not.toContain('[');
  });

  it('증분 스캔을 수행하지만 변화가 없으면 저장하지 않는다', async () => {
    hoisted.state.current = baseState({ cumulativeTokens: 900_000, currentStage: 'bushy' });
    await statusCommand({ line: true });
    expect(parser.scanAllSessions).toHaveBeenCalledTimes(1);
    expect(storage.saveState).not.toHaveBeenCalled();
  });

  it('새 토큰이 있으면 누적·오늘·세션에 같이 반영해 저장한다', async () => {
    const today = getLocalDateString(new Date());
    hoisted.state.current = baseState({ cumulativeTokens: 900_000, currentStage: 'bushy' });
    vi.mocked(parser.scanAllSessions).mockResolvedValueOnce({
      totalDelta: { inputTokens: 100_000, outputTokens: 20_000, total: 120_000 },
      byDay: { [today]: 120_000 },
      bySession: { s1: 120_000 },
      updatedOffsets: { '/a.jsonl': 10 },
      updatedTails: { '/a.jsonl': ['m1'] },
    });
    await statusCommand({ line: true });

    expect(storage.saveState).toHaveBeenCalledTimes(1);
    expect(hoisted.state.current?.cumulativeTokens).toBe(1_020_000);
    expect(logs[0]).toContain('📅 120K');
    expect(logs[0]).toContain('💬 120K');
  });

  it('상태바 갱신은 notifiedStage를 건드리지 않는다 (알림은 tick 몫)', async () => {
    hoisted.state.current = baseState({
      cumulativeTokens: 0,
      currentStage: 'smooth',
      notifiedStage: 'smooth',
    });
    vi.mocked(parser.scanAllSessions).mockResolvedValueOnce({
      totalDelta: { inputTokens: 600_000, outputTokens: 0, total: 600_000 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    });
    await statusCommand({ line: true });

    expect(hoisted.state.current?.currentStage).toBe('bushy');
    expect(hoisted.state.current?.notifiedStage).toBe('smooth');
  });

  it('다른 작업이 lock 중이면 저장 없이 읽기만 한다', async () => {
    hoisted.state.current = baseState({ cumulativeTokens: 900_000, currentStage: 'bushy' });
    vi.mocked(storage.withStateLock).mockRejectedValueOnce(
      Object.assign(new Error('busy'), { name: 'StateLockBusyError' }),
    );
    await statusCommand({ line: true });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('PromptFuzz');
    expect(storage.saveState).not.toHaveBeenCalled();
  });

  it('상태 파일이 손상되면 스택 대신 경고 한 줄', async () => {
    vi.mocked(storage.loadState).mockRejectedValueOnce(
      Object.assign(new Error('broken'), { name: 'StateCorruptError' }),
    );
    await statusCommand({ line: true });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('상태 파일 확인 필요');
  });

  it('오늘 토큰이 있으면 상태바에 반영된다', async () => {
    const today = getLocalDateString(new Date());
    hoisted.state.current = baseState({
      cumulativeTokens: 900_000,
      currentStage: 'bushy',
      dailyLog: { [today]: { date: today, tokensAdded: 120_000, peakStage: 'bushy', shaveCount: 0, stretchCount: 0 } },
    });
    await statusCommand({ line: true });
    expect(logs[0]).toContain('📅 120K');
  });

  it('stdin 없이 실행하면 가장 최근 활동 세션을 보여준다', async () => {
    hoisted.state.current = baseState({
      cumulativeTokens: 900_000,
      currentStage: 'bushy',
      sessions: {
        old: { tokens: 9_000_000, updatedAt: 1 },
        recent: { tokens: 45_000, updatedAt: 2 },
      },
    });
    await statusCommand({ line: true });
    expect(logs[0]).toContain('💬 45K');
  });
});
