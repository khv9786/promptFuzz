import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { mkdir, readFile, writeFile, rm, readdir, access, utimes } from 'node:fs/promises';

// 실제 ~/.promptfuzz 보호 — homedir을 임시 경로로 교체
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const fakeHome = `${actual.tmpdir()}/promptfuzz-storage-${process.pid}-${Date.now()}`;
  return { ...actual, homedir: () => fakeHome };
});

import { homedir } from 'node:os';
import {
  PROMPTFUZZ_DIR,
  STATE_FILE,
  StateCorruptError,
  StateLockBusyError,
  loadState,
  saveState,
  withStateLock,
  writeFileAtomic,
} from '../src/state/storage.js';
import { performShave, tick } from '../src/state/index.js';

const LOCK_FILE = `${STATE_FILE}.lock`;
const exists = (p: string) => access(p).then(() => true, () => false);

beforeEach(async () => {
  if (!PROMPTFUZZ_DIR.includes('promptfuzz-storage-')) throw new Error('homedir 모킹 실패');
  await rm(homedir(), { recursive: true, force: true });
  await mkdir(PROMPTFUZZ_DIR, { recursive: true });
});

afterAll(async () => {
  await rm(homedir(), { recursive: true, force: true });
});

describe('loadState 손상 보호', () => {
  it('파일이 없으면 초기 상태를 만든다', async () => {
    const s = await loadState();
    expect(s.cumulativeTokens).toBe(0);
    expect(await exists(STATE_FILE)).toBe(true);
  });

  it.each(['{ "cumulativeTokens": ', '', '[]', 'null'])('손상(%j)이면 throw하고 파일을 그대로 둔다', async (raw) => {
    await writeFile(STATE_FILE, raw);
    await expect(loadState()).rejects.toThrow(StateCorruptError);
    expect(await readFile(STATE_FILE, 'utf-8')).toBe(raw);
  });

  it('BOM이 있어도 읽는다', async () => {
    await saveState(await loadState());
    const raw = await readFile(STATE_FILE, 'utf-8');
    await writeFile(STATE_FILE, '﻿' + raw);
    expect((await loadState()).version).toBe('1.0');
  });
});

describe('writeFileAtomic', () => {
  it('temp 파일을 남기지 않고 내용을 교체한다', async () => {
    await writeFileAtomic(STATE_FILE, 'a');
    await writeFileAtomic(STATE_FILE, 'b');
    expect(await readFile(STATE_FILE, 'utf-8')).toBe('b');
    expect((await readdir(PROMPTFUZZ_DIR)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('withStateLock', () => {
  it('실행 중 lock을 잡고 끝나면 해제한다', async () => {
    await withStateLock(async () => {
      expect(await exists(LOCK_FILE)).toBe(true);
    });
    expect(await exists(LOCK_FILE)).toBe(false);
  });

  it('fn이 throw해도 lock을 해제한다', async () => {
    await expect(withStateLock(async () => { throw new Error('x'); })).rejects.toThrow('x');
    expect(await exists(LOCK_FILE)).toBe(false);
  });

  it('이미 잡혀 있으면 제한 시간 뒤 StateLockBusyError', async () => {
    await writeFile(LOCK_FILE, '');
    await expect(withStateLock(async () => 1, { timeoutMs: 0 })).rejects.toThrow(StateLockBusyError);
    expect(await exists(LOCK_FILE)).toBe(true); // 남의 lock은 건드리지 않음
  });

  it('오래된 lock은 회수한다', async () => {
    await writeFile(LOCK_FILE, '');
    const old = new Date(Date.now() - 60_000);
    await utimes(LOCK_FILE, old, old);
    expect(await withStateLock(async () => 'ok', { timeoutMs: 0 })).toBe('ok');
  });

  it('동시 호출은 직렬화되어 갱신이 유실되지 않는다', async () => {
    await saveState(await loadState());
    const bump = () =>
      withStateLock(async () => {
        const s = await loadState();
        await new Promise((r) => setTimeout(r, 5));
        await saveState({ ...s, statusViewCount: s.statusViewCount + 1 });
      }, { timeoutMs: 5000 });
    await Promise.all(Array.from({ length: 10 }, bump));
    expect((await loadState()).statusViewCount).toBe(10);
  });
});

describe('상태 엔진 연동', () => {
  it('면도는 lock 안에서 누적을 0으로 저장하고 이력을 남긴다', async () => {
    const s = await loadState();
    await saveState({ ...s, cumulativeTokens: 500_000, currentStage: 'bushy' });
    await performShave();
    expect((await loadState()).cumulativeTokens).toBe(0);
    expect((await loadState()).shaveHistory).toHaveLength(1);
  });

  it('손상된 상태에서 tick은 throw하고 파일을 보존한다', async () => {
    await writeFile(STATE_FILE, '{broken');
    await expect(tick()).rejects.toThrow(StateCorruptError);
    expect(await readFile(STATE_FILE, 'utf-8')).toBe('{broken');
    expect(await exists(LOCK_FILE)).toBe(false);
  });
});
