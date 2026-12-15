import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { mkdir, writeFile, rm } from 'node:fs/promises';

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
