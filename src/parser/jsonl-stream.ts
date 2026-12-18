import { createReadStream } from 'node:fs';
import type { UsageDelta } from '../types/index.js';

export interface EntryMeta {
  model: string | null;
  cwd: string | null;
}

export interface ParseResult {
  /** input = input_tokens + cache_creation. cache_read는 같은 컨텍스트 재읽기라 제외. */
  delta: UsageDelta;
  /** 로컬 날짜(YYYY-MM-DD) → 그날 토큰. 엔트리 timestamp 기준. */
  byDay: Record<string, number>;
  /** 개행으로 끝난 줄까지의 오프셋. 쓰는 중인 마지막 줄은 다음 증분에서 다시 읽음. */
  newOffset: number;
  /** 마지막 message.id 몇 개. 다음 증분 파싱의 중복 제거용. */
  tailIds: string[];
  /** cutoffMs가 주어졌을 때 그 시각 이후 엔트리의 토큰 합 (재구성용). 없으면 0. */
  sinceCutoff: number;
}

// 같은 id의 중복 줄은 4줄 이내에 몰려 있음(실측). 여유를 두고 기억.
const TAIL_ID_COUNT = 8;
const NEWLINE = 0x0a;

/**
 * JSONL 파일을 증분 파싱하며 usage 숫자만 추출한다.
 * 줄은 usage 추출 후 즉시 버리고 본문은 저장·누적하지 않는다.
 *
 * Claude Code는 한 메시지의 content 블록마다 같은 usage를 가진 줄을 따로 기록하므로
 * message.id 기준으로 한 번만 센다.
 *
 * @param filePath - JSONL 파일 경로
 * @param fromOffset - 마지막으로 읽은 바이트 오프셋
 * @param previousIds - 직전 파싱의 tailIds (청크 경계를 넘는 중복 제거)
 * @param cutoffMs - 지정하면 이 시각 이후 엔트리의 토큰을 sinceCutoff로 따로 합산
 * @param onEntry - 중복 제거를 거친 엔트리의 시각(ms)·토큰·모델·작업 폴더. timestamp를 못 읽으면 호출 안 함
 */
export async function parseJsonlFile(
  filePath: string,
  fromOffset: number = 0,
  previousIds: string[] = [],
  cutoffMs?: number,
  onEntry?: (at: number, tokens: number, meta: EntryMeta) => void,
): Promise<ParseResult> {
  let inputTokens = 0;
  let outputTokens = 0;
  let sinceCutoff = 0;
  const byDay: Record<string, number> = {};
  const seen = new Set(previousIds);
  const recentIds = [...previousIds];
  const fallbackDay = formatLocalDate(new Date());

  const handleLine = (line: string): void => {
    if (!line.trim()) return;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      return;
    }
    const found = extractUsage(entry);
    if (!found) return;

    if (found.id) {
      if (seen.has(found.id)) return;
      seen.add(found.id);
      recentIds.push(found.id);
    }
    inputTokens += found.input;
    outputTokens += found.output;
    const day = localDateOf(found.timestamp, fallbackDay);
    byDay[day] = (byDay[day] ?? 0) + found.input + found.output;
    const at = typeof found.timestamp === 'string' ? Date.parse(found.timestamp) : NaN;
    if (onEntry && !Number.isNaN(at)) onEntry(at, found.input + found.output, { model: found.model, cwd: found.cwd });
    if (cutoffMs !== undefined) {
      // timestamp를 못 읽는 엔트리는 최근 것으로 간주해 포함
      if (Number.isNaN(at) || at >= cutoffMs) sinceCutoff += found.input + found.output;
    }
  };

  let pending: Buffer = Buffer.alloc(0);
  let consumed = 0;
  for await (const chunk of createReadStream(filePath, { start: fromOffset })) {
    pending = pending.length ? Buffer.concat([pending, chunk as Buffer]) : (chunk as Buffer);
    const end = pending.lastIndexOf(NEWLINE);
    if (end === -1) continue;
    const complete = pending.subarray(0, end + 1);
    pending = pending.subarray(end + 1);
    consumed += complete.length;
    for (const line of complete.toString('utf-8').split('\n')) handleLine(line);
  }

  return {
    delta: { inputTokens, outputTokens, total: inputTokens + outputTokens },
    byDay,
    newOffset: fromOffset + consumed,
    tailIds: recentIds.slice(-TAIL_ID_COUNT),
    sinceCutoff,
  };
}

interface FoundUsage {
  id: string | null;
  input: number;
  output: number;
  timestamp: unknown;
  model: string | null;
  cwd: string | null;
}

/**
 * JSONL 한 엔트리에서 usage 정보만 추출.
 * Claude Code의 JSONL 포맷은 entry.message.usage 형태로 토큰 정보를 담는다.
 */
function extractUsage(entry: unknown): FoundUsage | null {
  if (!entry || typeof entry !== 'object') return null;
  const obj = entry as Record<string, unknown>;

  const message = obj.message;
  if (!message || typeof message !== 'object') return null;
  const msg = message as Record<string, unknown>;

  const usage = msg.usage;
  if (!usage || typeof usage !== 'object') return null;
  const u = usage as Record<string, unknown>;

  const input = toNumber(u.input_tokens) + toNumber(u.cache_creation_input_tokens);
  const output = toNumber(u.output_tokens);

  if (input === 0 && output === 0) return null;
  return {
    id: typeof msg.id === 'string' && msg.id ? msg.id : null,
    input,
    output,
    timestamp: obj.timestamp,
    model: typeof msg.model === 'string' ? msg.model : null,
    cwd: typeof obj.cwd === 'string' ? obj.cwd : null,
  };
}

function toNumber(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function formatLocalDate(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** ISO timestamp → 로컬 YYYY-MM-DD. 없거나 깨졌으면 fallback(오늘). */
function localDateOf(ts: unknown, fallback: string): string {
  if (typeof ts !== 'string') return fallback;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? fallback : formatLocalDate(d);
}
