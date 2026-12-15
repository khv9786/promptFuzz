import { readdir, stat } from 'node:fs/promises';
import { join, basename, dirname } from 'node:path';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { parseJsonlFile } from './jsonl-stream.js';
import type { UsageDelta } from '../types/index.js';

export const CLAUDE_PROJECTS_DIR = join(homedir(), '.claude', 'projects');

export interface ScanResult {
  totalDelta: UsageDelta;
  /** 로컬 날짜 → 그날 토큰 (엔트리 timestamp 기준) */
  byDay: Record<string, number>;
  /** 세션 id → 이번 스캔에서 늘어난 토큰 (서브에이전트는 부모 세션에 합산) */
  bySession: Record<string, number>;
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
 */
export async function scanAllSessions(
  previousOffsets: Record<string, number> = {},
  previousTails: Record<string, string[]> = {},
): Promise<ScanResult> {
  if (!existsSync(CLAUDE_PROJECTS_DIR)) {
    return {
      totalDelta: { inputTokens: 0, outputTokens: 0, total: 0 },
      byDay: {},
      bySession: {},
      updatedOffsets: previousOffsets,
      updatedTails: previousTails,
    };
  }

  const jsonlFiles = await findJsonlFiles(CLAUDE_PROJECTS_DIR);
  const updatedOffsets: Record<string, number> = { ...previousOffsets };
  const updatedTails: Record<string, string[]> = { ...previousTails };
  const byDay: Record<string, number> = {};
  const bySession: Record<string, number> = {};
  let totalInput = 0;
  let totalOutput = 0;

  for (const file of jsonlFiles) {
    const lastOffset = previousOffsets[file] ?? 0;
    let currentSize = 0;
    try {
      currentSize = (await stat(file)).size;
    } catch {
      continue;
    }

    if (currentSize <= lastOffset) continue;

    try {
      const { delta, byDay: fileDays, newOffset, tailIds } = await parseJsonlFile(
        file,
        lastOffset,
        previousTails[file] ?? [],
      );
      totalInput += delta.inputTokens;
      totalOutput += delta.outputTokens;
      for (const [day, n] of Object.entries(fileDays)) byDay[day] = (byDay[day] ?? 0) + n;
      if (delta.total > 0) {
        const sid = sessionIdOfFile(file);
        bySession[sid] = (bySession[sid] ?? 0) + delta.total;
      }
      updatedOffsets[file] = newOffset;
      updatedTails[file] = tailIds;
    } catch {
      continue;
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
    updatedOffsets,
    updatedTails,
  };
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
