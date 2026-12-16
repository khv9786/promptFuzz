import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { mkdir, writeFile, appendFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

// 실제 파서·storage를 임시 홈에서 end-to-end로 검증 (~/.claude, ~/.promptfuzz 미접촉)
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const fakeHome = `${actual.tmpdir()}/promptfuzz-engine-${process.pid}-${Date.now()}`;
  return { ...actual, homedir: () => fakeHome };
});

import { homedir } from 'node:os';
import { PROMPTFUZZ_DIR, loadState } from '../src/state/storage.js';
import { CLAUDE_PROJECTS_DIR } from '../src/parser/index.js';
import { tick, refreshState, performShave, sessionTokensFor } from '../src/state/index.js';

const PROJECT = `${CLAUDE_PROJECTS_DIR}/p1`;

function logLine(id: string, input: number, output = 0): string {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    message: { id, usage: { input_tokens: input, output_tokens: output } },
  }) + '\n';
}

beforeEach(async () => {
  if (!PROMPTFUZZ_DIR.includes('promptfuzz-engine-')) throw new Error('homedir 모킹 실패');
  await rm(homedir(), { recursive: true, force: true });
  await mkdir(`${PROJECT}/sess-a/subagents`, { recursive: true });
});

afterAll(async () => {
  await rm(homedir(), { recursive: true, force: true });
});

describe('세션별 합계', () => {
  it('서브에이전트는 부모 세션에 합산하고 다른 세션과 분리한다', async () => {
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 100_000));
    await writeFile(`${PROJECT}/sess-a/subagents/agent-1.jsonl`, logLine('m2', 20_000));
    await writeFile(`${PROJECT}/sess-b.jsonl`, logLine('m3', 5_000));

    const { state } = await tick();

    expect(state.cumulativeTokens).toBe(125_000);
    expect(sessionTokensFor(state, 'sess-a')).toBe(120_000);
    expect(sessionTokensFor(state, 'sess-b')).toBe(5_000);
    expect(sessionTokensFor(state, 'nope')).toBeNull();
  });

  it('증분 스캔에서도 세션 합계가 이어지고 중복 줄은 한 번만 센다', async () => {
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 100));
    await tick();
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 100) + logLine('m1', 100) + logLine('m2', 50));

    const { state } = await tick();
    expect(sessionTokensFor(state, 'sess-a')).toBe(150);
  });
});

describe('알림 기준(notifiedStage)', () => {
  it('상태바 갱신이 먼저 단계를 올려도 tick이 변화를 알린다', async () => {
    await loadState(); // 초기 상태 생성
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 600_000));

    const refreshed = await refreshState();
    expect(refreshed.currentStage).toBe('bushy');
    expect(refreshed.notifiedStage).toBe('smooth');

    const first = await tick();
    expect(first.stageChanged).toBe(true);
    expect(first.previousStage).toBe('smooth');
    expect(first.stage.id).toBe('bushy');

    const second = await tick();
    expect(second.stageChanged).toBe(false);
  });
});

function atDaysAgo(days: number, hour = 12): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d;
}
const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function stampedLine(id: string, input: number, at: Date): string {
  return JSON.stringify({
    timestamp: at.toISOString(),
    message: { id, usage: { input_tokens: input, output_tokens: 0 } },
  }) + '\n';
}

describe('구 방식 데이터 재구성', () => {
  const legacyEntry = (date: string, tokensAdded: number, peakStage: string) =>
    ({ date, tokensAdded, peakStage, shaveCount: 1, stretchCount: 0 });

  async function writeLegacyState(): Promise<{ d3: string; d2: string; d1: string; old: string }> {
    const d3 = localDate(atDaysAgo(3));
    const d2 = localDate(atDaysAgo(2));
    const d1 = localDate(atDaysAgo(1));
    const old = localDate(atDaysAgo(60));
    await mkdir(PROMPTFUZZ_DIR, { recursive: true });
    // countingVersion 없음 = 구 방식으로 저장된 state
    await writeFile(`${PROMPTFUZZ_DIR}/state.json`, JSON.stringify({
      version: '1.0',
      installedAt: atDaysAgo(20).toISOString(),
      cumulativeTokens: 9_999_999,
      currentStage: 'hermit',
      notifiedStage: 'hermit',
      lastJsonlOffset: { '/gone/deleted.jsonl': 123 },
      shaveHistory: [{ at: atDaysAgo(2).toISOString(), tokensAtShave: 5_000_000 }],
      dailyLog: {
        [d2]: legacyEntry(d2, 7_000_000, 'hermit'),
        [old]: legacyEntry(old, 5_000_000, 'rugged'),
      },
    }));
    return { d3, d2, d1, old };
  }

  async function writeLogs(): Promise<void> {
    await writeFile(
      `${PROJECT}/sess-a.jsonl`,
      stampedLine('m1', 150_000, atDaysAgo(3)) +
        stampedLine('m1', 150_000, atDaysAgo(3)) + // 중복 줄
        stampedLine('m2', 80_000, atDaysAgo(1)),
    );
  }

  it('누적은 마지막 면도 이후 로그 합계로, 일별은 로그가 남은 날짜만 교체한다', async () => {
    const { d3, d2, d1, old } = await writeLegacyState();
    await writeLogs();

    const { state, stageChanged } = await tick();

    expect(state.countingVersion).toBe(2);
    expect(state.cumulativeTokens).toBe(80_000); // 면도(2일 전) 이후는 어제 80K뿐
    expect(state.currentStage).toBe('stubble');
    expect(state.notifiedStage).toBe('stubble');
    expect(stageChanged).toBe(false); // hermit → stubble은 "자랐다"가 아님

    expect(state.dailyLog[d3]!.tokensAdded).toBe(150_000);
    expect(state.dailyLog[d2]!.tokensAdded).toBe(0); // 로그 구간인데 토큰이 없으면 0으로 교체
    expect(state.dailyLog[d2]!.peakStage).toBe('smooth');
    expect(state.dailyLog[d2]!.shaveCount).toBe(1); // 면도 횟수는 보존
    expect(state.dailyLog[d1]!.tokensAdded).toBe(80_000);
    expect(state.dailyLog[old]!.tokensAdded).toBe(5_000_000); // 로그가 없는 과거는 그대로

    expect(sessionTokensFor(state, 'sess-a')).toBe(230_000);
    expect(state.lastJsonlOffset['/gone/deleted.jsonl']).toBeUndefined();
  });

  it('상태바 갱신은 재구성을 하지 않고 tick에 맡긴다', async () => {
    await writeLegacyState();
    await writeLogs();

    const shown = await refreshState();
    expect(shown.countingVersion).toBe(1);
    expect(shown.cumulativeTokens).toBe(9_999_999);

    const { state } = await tick();
    expect(state.countingVersion).toBe(2);
    expect(state.cumulativeTokens).toBe(80_000);
  });

  it('재구성은 한 번만 일어나고 이후엔 증분으로 이어진다', async () => {
    await writeLegacyState();
    await writeLogs();
    await tick();

    await appendFile(`${PROJECT}/sess-a.jsonl`, stampedLine('m3', 10_000, new Date()));
    const { state, newTokens } = await tick();

    expect(newTokens).toBe(10_000);
    expect(state.cumulativeTokens).toBe(90_000);
  });

  it('새로 만든 state는 재구성하지 않는다', async () => {
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 1_000));
    const first = await loadState();
    expect(first.countingVersion).toBe(2);
    const { state } = await tick();
    expect(state.cumulativeTokens).toBe(1_000);
  });
});

describe('삭제된 로그 정리', () => {
  it('없어진 파일의 오프셋·꼬리를 증분 스캔에서도 정리한다', async () => {
    await mkdir(PROMPTFUZZ_DIR, { recursive: true });
    await writeFile(`${PROMPTFUZZ_DIR}/state.json`, JSON.stringify({
      version: '1.0',
      countingVersion: 2,
      installedAt: new Date().toISOString(),
      lastJsonlOffset: { '/gone/deleted.jsonl': 123 },
      lastMessageIds: { '/gone/deleted.jsonl': ['m9'] },
    }));
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 10));

    const { state } = await tick();

    expect(Object.keys(state.lastJsonlOffset)).toEqual([join(PROJECT, 'sess-a.jsonl')]);
    expect(state.lastMessageIds).not.toHaveProperty(['/gone/deleted.jsonl']);
  });
});

describe('면도 선스캔', () => {
  it('아직 못 읽은 토큰까지 반영해 기록하고 면도 직후 다시 자라지 않는다', async () => {
    await loadState();
    await writeFile(`${PROJECT}/sess-a.jsonl`, logLine('m1', 400_000));

    const shaved = await performShave();
    expect(shaved.shaveHistory).toHaveLength(1);
    expect(shaved.shaveHistory[0]!.tokensAtShave).toBe(400_000);
    expect(shaved.cumulativeTokens).toBe(0);
    expect(shaved.notifiedStage).toBe('smooth');

    const after = await tick();
    expect(after.newTokens).toBe(0);
    expect(after.state.cumulativeTokens).toBe(0);
    expect(after.stageChanged).toBe(false);
  });
});
