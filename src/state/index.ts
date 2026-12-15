import { loadState, saveState, withStateLock } from './storage.js';
import { scanAllSessions } from '../parser/index.js';
import { stageFromTokens } from './stages.js';
import { getProfile } from './profiles.js';
import {
  getLocalDateString,
  updateDailyTokens,
  recordDailyShave,
  recordDailyStretch,
  pruneOldEntries,
} from './dailyLog.js';
import type { BeardStage, PromptFuzzState, SessionTotal, StageInfo } from '../types/index.js';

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

/**
 * 새 로그를 스캔해 누적·일별·세션 합계에 반영한다. 저장은 호출자 몫이고 lock 안에서 호출해야 한다.
 * notifiedStage는 건드리지 않는다 — 알림은 Stop hook(tick)만 판단.
 */
async function applyScan(
  state: PromptFuzzState,
): Promise<{ updated: PromptFuzzState; stage: StageInfo; newTokens: number; changed: boolean }> {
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

  return { updated, stage, newTokens: totalDelta.total, changed };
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

  const { updated, stage, newTokens } = await applyScan(state);
  const next: PromptFuzzState = { ...updated, notifiedStage: stage.id };
  await saveState(next);

  return {
    state: next,
    stage,
    stageChanged: stage.id !== previousStage,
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
