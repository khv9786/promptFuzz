import { getLocalDateString } from './dailyLog.js';

export interface ActivityPoint {
  at: number; // epoch ms
  tokens: number;
}

export interface DayActivity {
  date: string;
  activeMs: number;
  tokens: number;
}

export const IDLE_GAP_MS = 15 * 60_000;

/** 로컬 월요일 00:00. */
export function startOfWeek(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/**
 * 월요일부터 오늘까지의 날짜별 활동 시간·토큰.
 * @param points 순서 무관. 여러 세션을 한데 정렬하므로 동시 세션은 한 번만 계산
 */
export function summarizeWeek(points: ActivityPoint[], now: Date): DayActivity[] {
  const days = new Map<string, DayActivity>();
  const cursor = startOfWeek(now);
  while (cursor <= now) {
    const date = getLocalDateString(cursor);
    days.set(date, { date, activeMs: 0, tokens: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  const sorted = [...points].sort((a, b) => a.at - b.at);
  let prev: number | null = null;
  for (const { at, tokens } of sorted) {
    const day = days.get(getLocalDateString(new Date(at)));
    if (day) day.tokens += tokens;
    if (prev !== null && at - prev <= IDLE_GAP_MS) addInterval(days, prev, at);
    prev = at;
  }
  return [...days.values()];
}

// 자정을 걸친 구간은 날짜별로 분할
function addInterval(days: Map<string, DayActivity>, from: number, to: number): void {
  let start = from;
  while (start < to) {
    const d = new Date(start);
    const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const end = Math.min(to, midnight);
    const day = days.get(getLocalDateString(d));
    if (day) day.activeMs += end - start;
    start = end;
  }
}
