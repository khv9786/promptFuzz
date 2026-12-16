import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import chalk from 'chalk';
import type { PromptFuzzState } from '../src/types/index.js';

// vi.mock 팩토리는 호이스팅되므로, mutable 핸들을 vi.hoisted로 노출한다.
const hoisted = vi.hoisted(() => ({
  state: { current: null as PromptFuzzState | null },
  scan: {
    current: {
      totalDelta: { inputTokens: 0, outputTokens: 0, total: 0 },
      byDay: {} as Record<string, number>,
      bySession: {} as Record<string, number>,
      updatedOffsets: {} as Record<string, number>,
      updatedTails: {} as Record<string, string[]>,
    },
  },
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
  scanAllSessions: vi.fn(async () => hoisted.scan.current),
  CLAUDE_PROJECTS_DIR: '/__nonexistent_for_test__',
}));

// 모킹 선언 후에 import (테스트 대상)
import { tickCommand } from '../src/commands/tick.js';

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

describe('tickCommand 출력', () => {
  let logs: string[];
  let spy: ReturnType<typeof vi.spyOn>;
  let previousChalkLevel: number;
  let origIsTTY: boolean | undefined;

  beforeEach(() => {
    // ANSI 색상 코드가 문자열 매칭을 깨뜨리지 않도록 chalk를 무색 모드로.
    previousChalkLevel = chalk.level;
    chalk.level = 0;

    // stdin을 TTY로 고정해 readHookInput이 즉시 null을 반환하게 함
    // (아니면 hook JSON 없는 실제 stdin을 200ms 타임아웃까지 기다림).
    origIsTTY = process.stdin.isTTY;
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });

    logs = [];
    spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      logs.push(args.map((a) => String(a)).join(' '));
    });
  });

  afterEach(() => {
    spy.mockRestore();
    chalk.level = previousChalkLevel;
    Object.defineProperty(process.stdin, 'isTTY', { value: origIsTTY, configurable: true });
  });

  /** stdout은 Claude Code가 파싱할 JSON 한 줄이어야 함. */
  function systemMessage(): string {
    expect(logs).toHaveLength(1);
    const parsed = JSON.parse(logs[0]!) as { systemMessage: string };
    expect(Object.keys(parsed)).toEqual(['systemMessage']);
    return parsed.systemMessage;
  }

  // medium 프로필 임계치: stubble 50K / bushy 300K / rugged 1.5M / hermit 5M

  it('단계 변화가 없으면 아무것도 출력하지 않는다', async () => {
    hoisted.state.current = baseState({
      cumulativeTokens: 50_000,
      currentStage: 'stubble',
    });
    hoisted.scan.current = {
      totalDelta: { inputTokens: 0, outputTokens: 0, total: 0 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    };

    await tickCommand();

    expect(logs).toHaveLength(0);
  });

  it('① 매끈 → ② 까끌까끌 상승 시 알림 출력, 안내(shave) 없음', async () => {
    hoisted.state.current = baseState({
      cumulativeTokens: 0,
      currentStage: 'smooth',
    });
    hoisted.scan.current = {
      totalDelta: { inputTokens: 30_000, outputTokens: 20_001, total: 50_001 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    };

    await tickCommand();

    const out = systemMessage();
    expect(out).toContain('수염이 자랐어요');
    expect(out).toContain('매끈');
    expect(out).toContain('까끌까끌');
    expect(out).not.toContain('promptfuzz shave');
    expect(out).not.toContain('💡');
  });

  it('② 까끌까끌 → ④ 따갑따갑 상승 시 알림 + 안내(shave) 포함', async () => {
    hoisted.state.current = baseState({
      cumulativeTokens: 50_000,
      currentStage: 'stubble',
    });
    hoisted.scan.current = {
      totalDelta: { inputTokens: 800_000, outputTokens: 650_001, total: 1_450_001 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    };

    await tickCommand();

    const out = systemMessage();
    expect(out).toContain('수염이 자랐어요');
    expect(out).toContain('까끌까끌');
    expect(out).toContain('따갑따갑');
    expect(out).toContain('promptfuzz shave');
    expect(out).toContain('💡');
  });

  it.each([
    ['', true],
    ['1', false],
  ])('NO_COLOR=%j이면 색상 %s, 구분선은 항상 없음', async (noColor, colored) => {
    vi.stubEnv('NO_COLOR', noColor);
    chalk.level = 0; // hook 환경(stdout 파이프)과 동일하게
    hoisted.state.current = baseState({ cumulativeTokens: 50_000, currentStage: 'stubble' });
    hoisted.scan.current = {
      totalDelta: { inputTokens: 1_450_001, outputTokens: 0, total: 1_450_001 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    };

    try {
      await tickCommand();
    } finally {
      vi.unstubAllEnvs();
    }

    const out = systemMessage();
    expect(out.includes('\u001b[')).toBe(colored);
    expect(out).not.toContain('━');
  });

  it('PROMPTFUZZ_COMPACT=1이면 systemMessage가 한 줄', async () => {
    vi.stubEnv('PROMPTFUZZ_COMPACT', '1');
    hoisted.state.current = baseState({ cumulativeTokens: 50_000, currentStage: 'stubble' });
    hoisted.scan.current = {
      totalDelta: { inputTokens: 1_450_001, outputTokens: 0, total: 1_450_001 },
      byDay: {},
      bySession: {},
      updatedOffsets: {},
      updatedTails: {},
    };

    try {
      await tickCommand();
    } finally {
      vi.unstubAllEnvs();
    }

    expect(systemMessage().split('\n')).toHaveLength(1);
  });
});
