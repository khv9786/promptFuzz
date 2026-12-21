import type { HookInput } from '../parser/hookInput.js';

export type CompactHint = 'weight' | 'rest' | null;

export const DEFAULT_COMPACT_HINT_TOKENS = 150_000;
export const MIN_COMPACT_HINT_TOKENS = 20_000;
export const MAX_COMPACT_HINT_TOKENS = 900_000;

// 캐시 만료 직전(쉬는 중) 구간. 이때 compact하면 컨텍스트를 싼 단가로 줄일 수 있음
const REST_WINDOW_MS = 10 * 60_000;

/** 임계값 해석. undefined=기본값, 0=끔. */
export function resolveCompactThreshold(stored: number | undefined): number {
  return stored === undefined ? DEFAULT_COMPACT_HINT_TOKENS : stored;
}

/**
 * compact 안내 시점 판정 (순수 함수).
 * weight: 컨텍스트가 임계값 이상. rest: 위 조건 + 캐시 만료 10분 이내 → "쉬기 전" 문구.
 * 임계값 0이거나 컨텍스트 크기를 모르면 null.
 */
export function compactHintFor(
  input: Pick<HookInput, 'contextTokens' | 'promptCache'> | null,
  threshold: number,
  nowMs: number,
): CompactHint {
  if (!input || threshold <= 0 || input.contextTokens === null) return null;
  if (input.contextTokens < threshold) return null;

  const pc = input.promptCache;
  if (pc?.warm && pc.expiresAt !== null) {
    const left = pc.expiresAt * 1000 - nowMs;
    if (left > 0 && left <= REST_WINDOW_MS) return 'rest';
  }
  return 'weight';
}

/**
 * config 입력 파싱. "150k"·"150000" → 토큰 수, "off" → 0, "default" → null(기본값 복귀).
 * 범위 밖이거나 형식이 틀리면 undefined.
 */
export function parseCompactHint(raw: string): number | null | undefined {
  const s = raw.trim().toLowerCase();
  if (s === 'off') return 0;
  if (s === 'default') return null;
  const m = /^(\d+(?:\.\d+)?)(k?)$/.exec(s);
  if (!m) return undefined;
  const n = Math.round(Number(m[1]) * (m[2] === 'k' ? 1000 : 1));
  if (n < MIN_COMPACT_HINT_TOKENS || n > MAX_COMPACT_HINT_TOKENS) return undefined;
  return n;
}

export function isValidCompactHint(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && (v === 0 || (v >= MIN_COMPACT_HINT_TOKENS && v <= MAX_COMPACT_HINT_TOKENS));
}
