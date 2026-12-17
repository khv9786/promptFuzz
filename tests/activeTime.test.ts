import { describe, it, expect } from 'vitest';
import { summarizeWeek, startOfWeek } from '../src/state/activeTime.js';
import { formatDuration, renderTime } from '../src/commands/time.js';

// 2026-12-16 = 수요일. 로컬 시간으로 생성해 타임존 무관
const at = (day: number, h: number, m = 0): number => new Date(2026, 11, day, h, m).getTime();
const now = new Date(2026, 11, 16, 23, 0);
const p = (ms: number, tokens = 100) => ({ at: ms, tokens });
const minutes = (points: Array<{ at: number; tokens: number }>) =>
  summarizeWeek(points, now).map((d) => d.activeMs / 60_000);

describe('summarizeWeek', () => {
  it('월요일부터 오늘까지', () => {
    expect(summarizeWeek([], now).map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
  });

  it('일요일은 직전 월요일이 시작', () => {
    expect(startOfWeek(new Date(2026, 11, 20, 9)).getDate()).toBe(14);
  });

  it('15분 이하 간격은 더함', () => {
    expect(minutes([p(at(16, 10)), p(at(16, 10, 10)), p(at(16, 10, 25))])).toEqual([0, 0, 25]);
  });

  it('15분 초과 간격은 휴식', () => {
    expect(minutes([p(at(16, 10)), p(at(16, 10, 16))])).toEqual([0, 0, 0]);
  });

  it('동시 세션은 한 번만', () => {
    expect(minutes([p(at(16, 10)), p(at(16, 10, 10)), p(at(16, 10)), p(at(16, 10, 10))])).toEqual([0, 0, 10]);
  });

  it('자정을 걸치면 날짜별로 나눔', () => {
    expect(minutes([p(at(15, 23, 55)), p(at(16, 0, 5))])).toEqual([0, 5, 5]);
  });

  it('주 시작 전 토큰·시간은 제외', () => {
    const days = summarizeWeek([p(at(13, 23, 55), 999), p(at(14, 0, 5), 7)], now);
    expect(days[0]).toEqual({ date: '2026-12-14', activeMs: 5 * 60_000, tokens: 7 });
  });
});

describe('time 출력', () => {
  it('시간 표기', () => {
    expect(formatDuration(0)).toBe('0분');
    expect(formatDuration(45 * 60_000)).toBe('45분');
    expect(formatDuration(260 * 60_000)).toBe('4시간 20분');
  });

  it('활동이 없으면 안내', () => {
    expect(renderTime(summarizeWeek([], now))).toContain('아직');
  });

  it('10분 미만이면 시간당 토큰 생략', () => {
    const out = renderTime(summarizeWeek([p(at(16, 10)), p(at(16, 10, 5))], now));
    expect(out).not.toContain('시간당');
  });

  it('충분하면 시간당 토큰 표시', () => {
    const out = renderTime(summarizeWeek([p(at(16, 10), 50_000), p(at(16, 10, 15), 50_000)], now));
    expect(out).toContain('시간당');
  });
});
