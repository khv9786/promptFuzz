import { loadState, saveState, withStateLock } from './storage.js';
import { scanAllSessions } from '../parser/index.js';
import { stageFromTokens, higherStage } from './stages.js';
import { getProfile } from './profiles.js';
import {
  createEmptyDailyEntry,
  getLocalDateString,
  updateDailyTokens,
  recordDailyShave,
  recordDailyStretch,
  pruneOldEntries,
} from './dailyLog.js';
import { DEFAULT_BUDDY_NAME, DEFAULT_USER_NAME } from './buddyName.js';
import { COUNTING_VERSION } from '../types/index.js';
import type { BeardStage, DailyEntry, PromptFuzzState, SessionTotal, StageInfo } from '../types/index.js';

export interface TickResult {
  state: PromptFuzzState;
  stage: StageInfo;
  stageChanged: boolean;
  previousStage: BeardStage;
  newTokens: number;
}

const MAX_SESSIONS = 20;

function sameRecord<T>(a: Record<string, T>, b: Record<string, T>, eq: (x: T, y: T) => boolean): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => k in b && eq(a[k] as T, b[k] as T));
}

function mergeSessions(
  prev: Record<string, SessionTotal> | undefined,
  bySession: Record<string, number>,
  now: number,
): Record<string, SessionTotal> {
  const merged = { ...(prev ?? {}) };
  for (const [id, tokens] of Object.entries(bySession)) {
    merged[id] = { tokens: (merged[id]?.tokens ?? 0) + tokens, updatedAt: now };
  }
  // 오래 안 쓴 세션부터 버려 state 크기 제한
  const recent = Object.entries(merged)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, MAX_SESSIONS);
  return Object.fromEntries(recent);
}

interface ScanOutcome {
  updated: PromptFuzzState;
  stage: StageInfo;
  newTokens: number;
  changed: boolean;
  /** 구 방식 데이터를 로그로 재구성한 경우 — 알림을 내지 않기 위한 신호 */
  rebuilt: boolean;
}

/** from~to(포함) 로컬 날짜 문자열 목록. */
function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const d = new Date(`${from}T12:00:00`);
  const end = new Date(`${to}T12:00:00`);
  while (d <= end) {
    out.push(getLocalDateString(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/**
 * 구 집계 방식(중복·캐시 읽기 포함)으로 쌓인 값을 남은 로그로 한 번 다시 계산한다.
 * - 누적: 마지막 면도(없으면 설치) 이후 로그 합계
 * - 일별: 로그가 남아 있는 날짜만 교체. 로그가 지워진 과거 날짜는 재계산할 수 없어 그대로 둠
 * - 세션·오프셋: 전체 스캔 결과로 교체 (삭제된 로그 항목도 함께 정리)
 */
async function rebuildFromLogs(state: PromptFuzzState): Promise<ScanOutcome> {
  const profile = getProfile(state.thresholdProfile);
  const since = Date.parse(state.shaveHistory[state.shaveHistory.length - 1]?.at ?? state.installedAt);
  const scan = await scanAllSessions({}, {}, Number.isNaN(since) ? 0 : since);

  const cumulative = scan.sinceCutoff;
  const stage = stageFromTokens(cumulative, profile);
  const today = getLocalDateString(new Date());

  const dailyLog: Record<string, DailyEntry> = { ...state.dailyLog };
  const logDates = Object.keys(scan.byDay).sort();
  if (logDates.length > 0) {
    for (const date of datesBetween(logDates[0]!, today)) {
      const tokens = scan.byDay[date] ?? 0;
      const prev = dailyLog[date];
      if (!prev && tokens === 0) continue;
      const dayStage = stageFromTokens(tokens, profile).id;
      dailyLog[date] = {
        ...(prev ?? createEmptyDailyEntry(date)),
        tokensAdded: tokens,
        peakStage: date === today ? higherStage(dayStage, stage.id) : dayStage,
      };
    }
  }

  const sessions = Object.fromEntries(
    Object.entries(scan.bySession)
      .map(([id, tokens]): [string, SessionTotal] => [id, { tokens, updatedAt: scan.sessionMtimes[id] ?? 0 }])
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_SESSIONS),
  );

  const updated: PromptFuzzState = {
    ...state,
    countingVersion: COUNTING_VERSION,
    cumulativeTokens: cumulative,
    lastJsonlOffset: scan.updatedOffsets,
    lastMessageIds: scan.updatedTails,
    currentStage: stage.id,
    notifiedStage: stage.id,
    sessions,
    dailyLog: pruneOldEntries(dailyLog),
  };
  return { updated, stage, newTokens: 0, changed: true, rebuilt: true };
}

/**
 * 새 로그를 스캔해 누적·일별·세션 합계에 반영한다. 저장은 호출자 몫이고 lock 안에서 호출해야 한다.
 * notifiedStage는 건드리지 않는다 — 알림은 Stop hook(tick)만 판단.
 */
async function applyScan(state: PromptFuzzState): Promise<ScanOutcome> {
  if ((state.countingVersion ?? COUNTING_VERSION) < COUNTING_VERSION) {
    return rebuildFromLogs(state);
  }
  const profile = getProfile(state.thresholdProfile);
  const { totalDelta, byDay, bySession, updatedOffsets, updatedTails } = await scanAllSessions(
    state.lastJsonlOffset,
    state.lastMessageIds,
  );

  const newCumulative = state.cumulativeTokens + totalDelta.total;
  const stage = stageFromTokens(newCumulative, profile);

  let updated: PromptFuzzState = {
    ...state,
    cumulativeTokens: newCumulative,
    lastJsonlOffset: updatedOffsets,
    lastMessageIds: updatedTails,
    currentStage: stage.id,
    sessions: mergeSessions(state.sessions, bySession, Date.now()),
  };

  // 날짜별 기록은 엔트리 timestamp 기준(자정 걸친 작업 정확). 단계는 오늘 칸에만 반영.
  const today = getLocalDateString(new Date());
  for (const [date, tokens] of Object.entries(byDay)) {
    const noon = new Date(`${date}T12:00:00`);
    updated = updateDailyTokens(updated, tokens, date === today ? stage.id : 'smooth', noon);
  }
  updated = { ...updated, dailyLog: pruneOldEntries(updated.dailyLog) };

  const changed =
    totalDelta.total > 0 ||
    updated.currentStage !== state.currentStage ||
    !sameRecord(state.lastJsonlOffset, updatedOffsets, (x, y) => x === y);

  return { updated, stage, newTokens: totalDelta.total, changed, rebuilt: false };
}

/**
 * Stop hook이 호출하는 갱신 함수. 스캔 후 단계 변화를 알림 기준(notifiedStage)과 비교한다.
 * 상태바가 먼저 currentStage를 올려도 알림이 사라지지 않도록 별도 기준을 둔다.
 */
export function tick(): Promise<TickResult> {
  // 첫 전체 스캔이 길 수 있어 대기 시간을 넉넉히
  return withStateLock(tickLocked, { timeoutMs: 5000 });
}

async function tickLocked(): Promise<TickResult> {
  const state = await loadState();
  const previousStage = state.notifiedStage ?? state.currentStage;

  const { updated, stage, newTokens, rebuilt } = await applyScan(state);
  const next: PromptFuzzState = { ...updated, notifiedStage: stage.id };
  await saveState(next);

  return {
    state: next,
    stage,
    // 재구성으로 달라진 단계는 "자랐다"가 아니므로 알리지 않음
    stageChanged: !rebuilt && stage.id !== previousStage,
    previousStage,
    newTokens,
  };
}

/**
 * 상태바용 갱신. lock을 기다리지 않고 한 번만 시도 — 바쁘면 StateLockBusyError.
 * 스캔 결과에 변화가 있을 때만 저장.
 */
export function refreshState(): Promise<PromptFuzzState> {
  return withStateLock(
    async () => {
      const state = await loadState();
      // 1회 재구성은 오래 걸릴 수 있고 상태바 프로세스는 도중에 취소됨 — tick·status에 맡김
      if ((state.countingVersion ?? COUNTING_VERSION) < COUNTING_VERSION) return state;
      const { updated, changed } = await applyScan(state);
      if (!changed) return state;
      await saveState(updated);
      return updated;
    },
    { timeoutMs: 0 },
  );
}

/**
 * 면도 — 직전까지의 새 토큰을 먼저 반영한 뒤 카운터를 0으로 리셋하고 이력에 기록한다.
 * (선반영 없이 리셋하면 아직 못 읽은 토큰이 면도 직후 다시 자람)
 * JSONL offset은 유지 (이미 읽은 내용을 다시 읽지 않기 위해).
 */
export function performShave(): Promise<PromptFuzzState> {
  return withStateLock(shaveLocked);
}

async function shaveLocked(): Promise<PromptFuzzState> {
  const { updated: scanned } = await applyScan(await loadState());
  let updated: PromptFuzzState = {
    ...scanned,
    cumulativeTokens: 0,
    currentStage: 'smooth',
    notifiedStage: 'smooth',
    shaveHistory: [
      ...scanned.shaveHistory,
      { at: new Date().toISOString(), tokensAtShave: scanned.cumulativeTokens },
    ].slice(-30),
  };
  updated = recordDailyShave(updated);
  await saveState(updated);
  return updated;
}

export function setBuddyName(name: string): Promise<void> {
  return withStateLock(async () => {
    const state = await loadState();
    // 기본 이름은 필드를 비워 둠
    await saveState({ ...state, buddyName: name === DEFAULT_BUDDY_NAME ? undefined : name });
  });
}

export function setUserName(name: string): Promise<void> {
  return withStateLock(async () => {
    const state = await loadState();
    await saveState({ ...state, userName: name === DEFAULT_USER_NAME ? undefined : name });
  });
}

export function recordStretchCard(cardId: string): Promise<void> {
  return withStateLock(async () => {
    const state = await loadState();
    const shown = [...state.stretchCardsShown, cardId].slice(-10);
    const updated = recordDailyStretch({ ...state, stretchCardsShown: shown });
    await saveState(updated);
  });
}

/**
 * 표시할 세션 토큰. sessionId를 알면 그 세션, 모르면(터미널에서 직접 실행) 가장 최근 활동 세션.
 * 면도와 무관하게 세션 시작부터의 합계(서브에이전트 포함).
 */
export function sessionTokensFor(state: PromptFuzzState, sessionId?: string | null): number | null {
  const sessions = state.sessions ?? {};
  if (sessionId) return sessions[sessionId]?.tokens ?? null;
  const latest = Object.values(sessions).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return latest?.tokens ?? null;
}

export async function getCurrentState(): Promise<{
  state: PromptFuzzState;
  stage: StageInfo;
}> {
  const state = await loadState();
  const profile = getProfile(state.thresholdProfile);
  return { state, stage: stageFromTokens(state.cumulativeTokens, profile) };
}

/**
 * status 조회 횟수를 1 증가시키고 새 값을 반환.
 * 교육 멘트는 이 값(1부터)으로 결정한다.
 */
export function incrementStatusView(): Promise<number> {
  return withStateLock(async () => {
    const state = await loadState();
    const next = (state.statusViewCount ?? 0) + 1;
    await saveState({ ...state, statusViewCount: next });
    return next;
  });
}
