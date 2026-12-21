import { describe, it, expect } from 'vitest';
import {
  compactHintFor,
  parseCompactHint,
  resolveCompactThreshold,
  isValidCompactHint,
  DEFAULT_COMPACT_HINT_TOKENS,
} from '../src/state/compactHint.js';

const NOW = 1_800_000_000_000;
const cache = (leftMs: number, warm = true) => ({ warm, expiresAt: (NOW + leftMs) / 1000 });

describe('compactHintFor', () => {
  it('임계값 미만이면 null', () => {
    expect(compactHintFor({ contextTokens: 149_999, promptCache: null }, 150_000, NOW)).toBeNull();
  });

  it('임계값 이상이면 weight', () => {
    expect(compactHintFor({ contextTokens: 150_000, promptCache: null }, 150_000, NOW)).toBe('weight');
  });

  it('캐시 만료 10분 이내면 rest', () => {
    expect(compactHintFor({ contextTokens: 200_000, promptCache: cache(9 * 60_000) }, 150_000, NOW)).toBe('rest');
  });

  it('캐시가 넉넉하거나 이미 식었으면 weight', () => {
    expect(compactHintFor({ contextTokens: 200_000, promptCache: cache(30 * 60_000) }, 150_000, NOW)).toBe('weight');
    expect(compactHintFor({ contextTokens: 200_000, promptCache: cache(-1000) }, 150_000, NOW)).toBe('weight');
    expect(compactHintFor({ contextTokens: 200_000, promptCache: cache(5 * 60_000, false) }, 150_000, NOW)).toBe('weight');
  });

  it('임계값 0(끔)·입력 없음·컨텍스트 모름이면 null', () => {
    expect(compactHintFor({ contextTokens: 900_000, promptCache: null }, 0, NOW)).toBeNull();
    expect(compactHintFor(null, 150_000, NOW)).toBeNull();
    expect(compactHintFor({ contextTokens: null, promptCache: null }, 150_000, NOW)).toBeNull();
  });
});

describe('parseCompactHint', () => {
  it.each([
    ['150k', 150_000],
    ['150000', 150_000],
    ['off', 0],
    ['default', null],
    ['  120k ', 120_000],
  ])('%s', (raw, expected) => {
    expect(parseCompactHint(raw)).toBe(expected);
  });

  it('범위 밖·형식 오류는 undefined', () => {
    for (const raw of ['10k', '2000k', 'abc', '-5', '', '150 k']) {
      expect(parseCompactHint(raw)).toBeUndefined();
    }
  });
});

describe('resolveCompactThreshold / isValidCompactHint', () => {
  it('없으면 기본값 150k, 0은 그대로(끔)', () => {
    expect(resolveCompactThreshold(undefined)).toBe(DEFAULT_COMPACT_HINT_TOKENS);
    expect(DEFAULT_COMPACT_HINT_TOKENS).toBe(150_000);
    expect(resolveCompactThreshold(0)).toBe(0);
  });

  it('state 검증: 범위 안 숫자와 0만 유효', () => {
    expect(isValidCompactHint(0)).toBe(true);
    expect(isValidCompactHint(150_000)).toBe(true);
    for (const v of [5, 5_000_000, NaN, '150000', null, -1]) expect(isValidCompactHint(v)).toBe(false);
  });
});
