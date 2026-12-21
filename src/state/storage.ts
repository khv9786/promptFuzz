import { mkdir, readFile, open, rename, unlink, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { COUNTING_VERSION } from '../types/index.js';
import type { BeardStage, PromptFuzzState, SessionTotal } from '../types/index.js';
import { isValidProfileId, DEFAULT_PROFILE } from './profiles.js';
import { isValidQuietHours } from './quietHours.js';
import { isValidCompactHint } from './compactHint.js';

const VALID_STAGES: readonly BeardStage[] = ['smooth', 'stubble', 'bushy', 'rugged', 'hermit'];

export const PROMPTFUZZ_DIR = join(homedir(), '.promptfuzz');
export const STATE_FILE = join(PROMPTFUZZ_DIR, 'state.json');

const CURRENT_VERSION = '1.0';

function createInitialState(): PromptFuzzState {
  return {
    version: CURRENT_VERSION,
    countingVersion: COUNTING_VERSION,
    installedAt: new Date().toISOString(),
    cumulativeTokens: 0,
    lastJsonlOffset: {},
    lastMessageIds: {},
    currentStage: 'smooth',
    notifiedStage: 'smooth',
    shaveHistory: [],
    stretchCardsShown: [],
    onboardingShaveDone: false,
    thresholdProfile: DEFAULT_PROFILE,
    dailyLog: {},
    statusViewCount: 0,
    quietHours: null,
    sessions: {},
  };
}

export async function ensureDir(): Promise<void> {
  if (!existsSync(PROMPTFUZZ_DIR)) {
    await mkdir(PROMPTFUZZ_DIR, { recursive: true, mode: 0o700 });
  }
}

export class StateCorruptError extends Error {
  constructor(reason: string) {
    super(`${STATE_FILE}을 읽을 수 없어 그대로 두었어요. (${reason}) 'promptfuzz reset'으로 초기화할 수 있어요.`);
    this.name = 'StateCorruptError';
  }
}

export class StateLockBusyError extends Error {
  constructor() {
    super('다른 PromptFuzz 작업이 진행 중이에요. 잠시 뒤 다시 시도해 주세요.');
    this.name = 'StateLockBusyError';
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// Windows는 상대가 파일을 연 순간 rename/read가 잠깐 실패 — 짧게 재시도
const TRANSIENT_FS_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

async function retryTransient<T>(op: () => Promise<T>, attempts = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await op();
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (i >= attempts || !code || !TRANSIENT_FS_CODES.has(code)) throw err;
      await sleep(20 * i);
    }
  }
}

/** temp 파일에 쓰고 rename — 쓰는 도중 읽는 쪽에 잘린 파일이 보이지 않게. */
export async function writeFileAtomic(path: string, data: string, mode = 0o600): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  const handle = await open(tmp, 'w', mode);
  try {
    await handle.writeFile(data, 'utf-8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await retryTransient(() => rename(tmp, path));
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}

// 파일이 없을 때만 초기화 — 읽기 실패를 초기값으로 덮으면 누적·offset이 날아가 다음 tick에 전체 로그를 다시 합산
export async function loadState(): Promise<PromptFuzzState> {
  await ensureDir();

  let raw: string;
  try {
    raw = await retryTransient(() => readFile(STATE_FILE, 'utf-8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw new StateCorruptError((err as Error).message);
    const initial = createInitialState();
    await saveState(initial);
    return initial;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.replace(/^﻿/, ''));
  } catch (err) {
    throw new StateCorruptError((err as Error).message);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new StateCorruptError('JSON 객체가 아님');
  }
  return migrate(parsed as PromptFuzzState);
}

export async function saveState(state: PromptFuzzState): Promise<void> {
  await ensureDir();
  await writeFileAtomic(STATE_FILE, JSON.stringify(state, null, 2));
}

const LOCK_STALE_MS = 30_000; // 비정상 종료로 남은 lock 회수 기준
const LOCK_POLL_MS = 25;

/**
 * 읽기-변경-저장 구간 직렬화. 상태바(2초)와 Stop hook이 서로의 변경(면도 등)을 덮지 않게 함.
 * timeoutMs 0이면 한 번만 시도 — 상태바처럼 기다릴 수 없는 호출용.
 *
 * @throws StateLockBusyError 제한 시간 안에 lock을 못 잡음
 */
export async function withStateLock<T>(
  fn: () => Promise<T>,
  opts: { timeoutMs?: number } = {},
): Promise<T> {
  const lockFile = `${STATE_FILE}.lock`;
  const deadline = Date.now() + (opts.timeoutMs ?? 2000);
  await ensureDir();

  for (;;) {
    try {
      const handle = await open(lockFile, 'wx', 0o600);
      await handle.close();
      break;
    } catch (err) {
      // Windows는 상대가 lock을 막 지우는 중이면 EEXIST 대신 EPERM/EACCES/EBUSY — 마찬가지로 "바쁨"
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST' && !(code && TRANSIENT_FS_CODES.has(code))) throw err;
      const age = await stat(lockFile).then((s) => Date.now() - s.mtimeMs, () => 0);
      if (age > LOCK_STALE_MS) {
        await unlink(lockFile).catch(() => {});
        continue;
      }
      if (Date.now() >= deadline) throw new StateLockBusyError();
      await sleep(LOCK_POLL_MS);
    }
  }

  try {
    return await fn();
  } finally {
    // 해제 실패로 lock이 남으면 30초간 모두 대기하므로 일시 오류는 재시도
    await retryTransient(() => unlink(lockFile)).catch(() => {});
  }
}

function isValidSessionTotal(v: unknown): v is SessionTotal {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.tokens === 'number' && Number.isFinite(s.tokens) &&
    typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt)
  );
}

function migrate(state: PromptFuzzState): PromptFuzzState {
  const defaults = createInitialState();
  const merged: PromptFuzzState = {
    ...defaults,
    ...state,
    version: CURRENT_VERSION,
    onboardingShaveDone: state.onboardingShaveDone ?? false,
    // defaults 스프레드가 구 state를 최신 버전으로 덮지 않게 명시 — 없으면 구 방식(1)
    countingVersion: typeof state.countingVersion === 'number' ? state.countingVersion : 1,
  };

  // 손상되거나 수동 편집된 state.json 방어 — nullish 병합만으로는
  // 잘못된 문자열/타입을 못 막으므로 명시적 타입 가드.
  if (!isValidProfileId(merged.thresholdProfile)) {
    merged.thresholdProfile = DEFAULT_PROFILE;
  }
  if (typeof merged.dailyLog !== 'object' || merged.dailyLog === null) {
    merged.dailyLog = {};
  }
  if (typeof merged.statusViewCount !== 'number' || !Number.isFinite(merged.statusViewCount)) {
    merged.statusViewCount = 0;
  }
  if (!isValidQuietHours(merged.quietHours)) {
    merged.quietHours = null;
  }
  if (merged.compactHintTokens !== undefined && !isValidCompactHint(merged.compactHintTokens)) {
    delete merged.compactHintTokens;
  }

  // 숫자/배열/단계 필드 가드 — null/문자열/음수로 인한 런타임 크래시 방지.
  // (예: cumulativeTokens가 null이면 .toLocaleString()에서 터짐)
  if (typeof merged.cumulativeTokens !== 'number' || !Number.isFinite(merged.cumulativeTokens) || merged.cumulativeTokens < 0) {
    merged.cumulativeTokens = 0;
  }
  if (!Array.isArray(merged.shaveHistory)) {
    merged.shaveHistory = [];
  }
  if (!Array.isArray(merged.stretchCardsShown)) {
    merged.stretchCardsShown = [];
  }
  if (typeof merged.lastJsonlOffset !== 'object' || merged.lastJsonlOffset === null || Array.isArray(merged.lastJsonlOffset)) {
    merged.lastJsonlOffset = {};
  }
  if (typeof merged.lastMessageIds !== 'object' || merged.lastMessageIds === null || Array.isArray(merged.lastMessageIds)) {
    merged.lastMessageIds = {};
  }
  if (!VALID_STAGES.includes(merged.currentStage)) {
    merged.currentStage = 'smooth';
  }
  // 구버전 state엔 없음 — 로드 시점의 단계로 채워야 상태바가 먼저 단계를 올려도 첫 알림이 유지됨
  if (!merged.notifiedStage || !VALID_STAGES.includes(merged.notifiedStage)) {
    merged.notifiedStage = merged.currentStage;
  }
  if (typeof merged.sessions !== 'object' || merged.sessions === null || Array.isArray(merged.sessions)) {
    merged.sessions = {};
  } else {
    merged.sessions = Object.fromEntries(
      Object.entries(merged.sessions).filter(([, v]) => isValidSessionTotal(v)),
    );
  }
  delete merged.currentSession; // 구버전 필드, sessions로 대체됨

  return merged;
}
