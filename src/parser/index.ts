import { readdir, stat } from 'node:fs/promises';
import { join, basename, dirname, relative, sep } from 'node:path';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { parseJsonlFile } from './jsonl-stream.js';
import type { UsageDelta } from '../types/index.js';
import type { UsageEntry } from '../state/breakdown.js';

export const CLAUDE_PROJECTS_DIR = join(homedir(), '.claude', 'projects');

export interface ScanResult {
  totalDelta: UsageDelta;
  /** 로컬 날짜 → 그날 토큰 (엔트리 timestamp 기준) */
  byDay: Record<string, number>;
  /** 세션 id → 이번 스캔에서 늘어난 토큰 (서브에이전트는 부모 세션에 합산) */
  bySession: Record<string, number>;
  /** 세션 id → 그 세션 로그 파일의 마지막 수정 시각(ms). 재구성 시 최근 세션 정렬용. */
  sessionMtimes: Record<string, number>;
  /** cutoffMs 이후 엔트리의 토큰 합 (재구성용) */
  sinceCutoff: number;
  updatedOffsets: Record<string, number>;
  /** 파일별 마지막 message.id (다음 스캔의 중복 제거용) */
  updatedTails: Record<string, string[]>;
}

/**
 * 로그 경로에서 세션 id를 구한다.
 *   <project>/<session>.jsonl
 *   <project>/<session>/subagents/agent-*.jsonl  → 부모 세션
 */
export function sessionIdOfFile(file: string): string {
  const dir = dirname(file);
  if (basename(dir) === 'subagents') return basename(dirname(dir));
  return basename(file, '.jsonl');
}

/**
 * Claude Code 프로젝트 디렉토리 전체를 스캔해
 * 모든 JSONL 파일의 새 토큰을 합산한다.
 *
 * @param previousOffsets - 파일별로 마지막에 읽은 위치 (state.json에서)
 * @param previousTails - 파일별 직전 message.id 꼬리 (state.json에서)
 * @param cutoffMs - 재구성용. 이 시각 이후 토큰을 sinceCutoff로 따로 합산
 */
export async function scanAllSessions(
  previousOffsets: Record<string, number> = {},
  previousTails: Record<string, string[]> = {},
  cutoffMs?: number,
): Promise<ScanResult> {
  if (!existsSync(CLAUDE_PROJECTS_DIR)) {
    return {
      totalDelta: { inputTokens: 0, outputTokens: 0, total: 0 },
      byDay: {},
      bySession: {},
      sessionMtimes: {},
      sinceCutoff: 0,
      updatedOffsets: previousOffsets,
      updatedTails: previousTails,
    };
  }

  const jsonlFiles = await findJsonlFiles(CLAUDE_PROJECTS_DIR);
  const updatedOffsets: Record<string, number> = { ...previousOffsets };
  const updatedTails: Record<string, string[]> = { ...previousTails };
  const byDay: Record<string, number> = {};
  const bySession: Record<string, number> = {};
  const sessionMtimes: Record<string, number> = {};
  let sinceCutoff = 0;
  let totalInput = 0;
  let totalOutput = 0;

  for (const file of jsonlFiles) {
    const lastOffset = previousOffsets[file] ?? 0;
    let currentSize = 0;
    let mtimeMs = 0;
    try {
      const st = await stat(file);
      currentSize = st.size;
      mtimeMs = st.mtimeMs;
    } catch {
      continue;
    }

    if (currentSize <= lastOffset) continue;

    try {
      const { delta, byDay: fileDays, newOffset, tailIds, sinceCutoff: fileSince } = await parseJsonlFile(
        file,
        lastOffset,
        previousTails[file] ?? [],
        cutoffMs,
      );
      sinceCutoff += fileSince;
      totalInput += delta.inputTokens;
      totalOutput += delta.outputTokens;
      for (const [day, n] of Object.entries(fileDays)) byDay[day] = (byDay[day] ?? 0) + n;
      if (delta.total > 0) {
        const sid = sessionIdOfFile(file);
        bySession[sid] = (bySession[sid] ?? 0) + delta.total;
        sessionMtimes[sid] = Math.max(sessionMtimes[sid] ?? 0, mtimeMs);
      }
      updatedOffsets[file] = newOffset;
      updatedTails[file] = tailIds;
    } catch {
      continue;
    }
  }

  // 삭제된 로그의 오프셋·꼬리는 정리. 목록 조회가 일부 실패해도 안전하도록 실제로 없는 파일만.
  for (const file of Object.keys(updatedOffsets)) {
    if (!existsSync(file)) {
      delete updatedOffsets[file];
      delete updatedTails[file];
    }
  }

  return {
    totalDelta: {
      inputTokens: totalInput,
      outputTokens: totalOutput,
      total: totalInput + totalOutput,
    },
    byDay,
    bySession,
    sessionMtimes,
    sinceCutoff,
    updatedOffsets,
    updatedTails,
  };
}

/**
 * sinceMs 이후의 활동 시각·토큰. 조회 전용 — offset·state를 건드리지 않음.
 */
export async function scanActivity(sinceMs: number): Promise<Array<{ at: number; tokens: number }>> {
  if (!existsSync(CLAUDE_PROJECTS_DIR)) return [];
  const points: Array<{ at: number; tokens: number }> = [];
  for (const file of await findJsonlFiles(CLAUDE_PROJECTS_DIR)) {
    try {
      // append 전용 로그라 mtime이 범위 이전이면 읽을 필요 없음
      if ((await stat(file)).mtimeMs < sinceMs) continue;
      await parseJsonlFile(file, 0, [], undefined, (at, tokens) => {
        if (at >= sinceMs) points.push({ at, tokens });
      });
    } catch {
      continue;
    }
  }
  return points;
}

/** sinceMs 이후의 엔트리별 사용 내역. 조회 전용. */
export async function scanBreakdown(sinceMs: number): Promise<UsageEntry[]> {
  if (!existsSync(CLAUDE_PROJECTS_DIR)) return [];
  const entries: UsageEntry[] = [];
  for (const file of await findJsonlFiles(CLAUDE_PROJECTS_DIR)) {
    const projectDir = relative(CLAUDE_PROJECTS_DIR, file).split(sep)[0]!;
    const isSubagent = basename(dirname(file)) === 'subagents';
    try {
      if ((await stat(file)).mtimeMs < sinceMs) continue;
      await parseJsonlFile(file, 0, [], undefined, (at, tokens, meta) => {
        if (at >= sinceMs) entries.push({ tokens, projectDir, isSubagent, ...meta });
      });
    } catch {
      continue;
    }
  }
  return entries;
}

async function findJsonlFiles(dir: string): Promise<string[]> {
  const results: string[] = [];
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...await findJsonlFiles(full));
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        results.push(full);
      }
    }
  } catch {
    // 권한 등 문제 시 조용히 스킵
  }
  return results;
}
