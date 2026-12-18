import { readFile, copyFile, mkdir, rename, open, stat, realpath } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

export const CLAUDE_SETTINGS = join(homedir(), '.claude', 'settings.json');
export const HOOK_COMMAND = 'promptfuzz tick';
export const SHORTCUT_COMMAND = 'promptfuzz prompt';
/** 우리가 설치하는 statusLine 명령 문자열 (식별 기준). */
export const PROMPTFUZZ_STATUSLINE_COMMAND = 'promptfuzz status --line';

interface HookEntry {
  type?: string;
  command?: string;
}

interface HookMatcher {
  matcher?: string;
  hooks?: HookEntry[];
}

export interface StatusLineConfig {
  type?: string;
  command?: string;
  padding?: number;
  refreshInterval?: number; // 초 단위. 리사이즈 후 COLUMNS 갱신을 위한 주기적 재실행.
  [key: string]: unknown;
}

export interface ClaudeSettings {
  hooks?: {
    Stop?: HookMatcher[];
    [key: string]: HookMatcher[] | undefined;
  };
  statusLine?: StatusLineConfig;
  [key: string]: unknown;
}

export class SettingsReadError extends Error {
  constructor(reason: string) {
    super(`${CLAUDE_SETTINGS}을 읽을 수 없어 아무것도 바꾸지 않았어요. (${reason})`);
    this.name = 'SettingsReadError';
  }
}

// 파일 없음·빈 파일만 {} — 읽기 실패를 {}로 넘기면 다음 쓰기에서 원본 유실
export async function readSettings(): Promise<ClaudeSettings> {
  let raw: string;
  try {
    raw = await readFile(CLAUDE_SETTINGS, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw new SettingsReadError((err as Error).message);
  }
  const text = raw.replace(/^﻿/, '').trim();
  if (!text) return {};

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new SettingsReadError((err as Error).message);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SettingsReadError('JSON 객체가 아님');
  }
  return parsed as ClaudeSettings;
}

/**
 * 원자적 쓰기: temp 파일에 쓰고 fsync 후 rename.
 * rename은 OS 레벨 원자적이라 쓰기가 중단돼도 원본 또는 완성본만 남는다
 * (잘린 파일이 생기지 않음). *남의* Claude 설정이라 손상 방지가 중요.
 */
export async function writeSettings(settings: ClaudeSettings): Promise<void> {
  await mkdir(dirname(CLAUDE_SETTINGS), { recursive: true });
  // symlink는 링크를 유지하고 실제 파일에 씀
  const target = await realpath(CLAUDE_SETTINGS).catch(() => CLAUDE_SETTINGS);
  const mode = await stat(target).then((s) => s.mode & 0o777, () => undefined);
  const tmp = `${target}.promptfuzz.tmp`;
  const data = JSON.stringify(settings, null, 2);

  const handle = await open(tmp, 'w', mode);
  try {
    if (mode !== undefined) await handle.chmod(mode).catch(() => {});
    await handle.writeFile(data, 'utf-8');
    await handle.sync(); // 디스크 플러시 (best-effort)
  } finally {
    await handle.close();
  }

  await rename(tmp, target);
}

export async function backupSettings(): Promise<void> {
  if (!existsSync(CLAUDE_SETTINGS)) return;
  const backup = `${CLAUDE_SETTINGS}.promptfuzz.bak`;
  await copyFile(CLAUDE_SETTINGS, backup);
}

function hasHook(settings: ClaudeSettings, event: string, command: string): boolean {
  return Boolean(settings.hooks?.[event]?.some((m) => m.hooks?.some((h) => h.command === command)));
}

/** 지정한 이벤트에 우리 hook을 추가한다. 기존 hook은 그대로 보존. */
async function addHook(event: string, command: string): Promise<{ alreadyInstalled: boolean }> {
  const settings = await readSettings();
  if (hasHook(settings, event, command)) return { alreadyInstalled: true };

  // 실제로 바꿀 때만 백업 — 재설치가 원본 백업을 덮지 않게
  await backupSettings();
  settings.hooks ??= {};
  (settings.hooks[event] ??= []).push({ hooks: [{ type: 'command', command }] });
  await writeSettings(settings);
  return { alreadyInstalled: false };
}

export function installHook(): Promise<{ alreadyInstalled: boolean }> {
  return addHook('Stop', HOOK_COMMAND);
}

/** Stop hook과 단축어 hook을 함께 등록. 따로 쓰면 두 번째 백업이 원본 백업을 덮어씀. */
export async function installHooks(): Promise<{ hookAlreadyInstalled: boolean; shortcutAlreadyInstalled: boolean }> {
  const settings = await readSettings();
  const hookAlreadyInstalled = hasHook(settings, 'Stop', HOOK_COMMAND);
  const shortcutAlreadyInstalled = hasHook(settings, 'UserPromptSubmit', SHORTCUT_COMMAND);
  if (hookAlreadyInstalled && shortcutAlreadyInstalled) return { hookAlreadyInstalled, shortcutAlreadyInstalled };

  await backupSettings();
  settings.hooks ??= {};
  if (!hookAlreadyInstalled) (settings.hooks.Stop ??= []).push({ hooks: [{ type: 'command', command: HOOK_COMMAND }] });
  if (!shortcutAlreadyInstalled) {
    (settings.hooks.UserPromptSubmit ??= []).push({ hooks: [{ type: 'command', command: SHORTCUT_COMMAND }] });
  }
  await writeSettings(settings);
  return { hookAlreadyInstalled, shortcutAlreadyInstalled };
}

/** 입력창 단축어(면도·수염)용 UserPromptSubmit hook. */
export function installShortcut(): Promise<{ alreadyInstalled: boolean }> {
  return addHook('UserPromptSubmit', SHORTCUT_COMMAND);
}

export async function uninstallShortcut(): Promise<{ removed: boolean }> {
  const settings = await readSettings();
  if (!stripHook(settings, 'UserPromptSubmit', SHORTCUT_COMMAND)) return { removed: false };
  await backupSettings();
  await writeSettings(settings);
  return { removed: true };
}

/** settings에서 지정한 우리 hook만 제거(다른 hook 보존). 제거했으면 true. */
function stripHook(settings: ClaudeSettings, event: string, command: string): boolean {
  const matchers = settings.hooks?.[event];
  if (!settings.hooks || !matchers) return false;

  let removed = false;
  const filtered: HookMatcher[] = [];

  for (const matcher of matchers) {
    const remainingHooks = (matcher.hooks ?? []).filter((h) => {
      if (h.command === command) {
        removed = true;
        return false;
      }
      return true;
    });
    if (remainingHooks.length > 0) {
      filtered.push({ ...matcher, hooks: remainingHooks });
    }
  }

  if (!removed) return false;
  if (filtered.length > 0) {
    settings.hooks[event] = filtered;
  } else {
    delete settings.hooks[event];
    if (Object.keys(settings.hooks).length === 0) {
      delete settings.hooks;
    }
  }
  return removed;
}

/** settings에서 PromptFuzz 상태바만 제거(남의 statusLine은 보존). 제거했으면 true. */
function stripStatusLine(settings: ClaudeSettings): boolean {
  if (settings.statusLine?.command !== PROMPTFUZZ_STATUSLINE_COMMAND) return false;
  delete settings.statusLine;
  return true;
}

/**
 * PromptFuzz가 추가한 Stop hook, 단축어 hook, 상태바를 함께 제거한다. 남의 설정은 보존.
 * 한 번 읽고 한 번 쓴다 — 따로 지우면 두 번째 백업이 첫 결과로 원본 백업을 덮어씀.
 * 바뀐 게 없으면 백업도 쓰기도 하지 않는다.
 */
export async function uninstallAll(): Promise<{
  hookRemoved: boolean;
  shortcutRemoved: boolean;
  statusLineRemoved: boolean;
}> {
  if (!existsSync(CLAUDE_SETTINGS)) return { hookRemoved: false, shortcutRemoved: false, statusLineRemoved: false };

  const settings = await readSettings();
  const hookRemoved = stripHook(settings, 'Stop', HOOK_COMMAND);
  const shortcutRemoved = stripHook(settings, 'UserPromptSubmit', SHORTCUT_COMMAND);
  const statusLineRemoved = stripStatusLine(settings);

  if (hookRemoved || shortcutRemoved || statusLineRemoved) {
    // 수정 전 백업 (install과 동일 정책 — 남의 설정이므로 안전망).
    await backupSettings();
    await writeSettings(settings);
  }
  return { hookRemoved, shortcutRemoved, statusLineRemoved };
}

// 조회 전용 — status·info가 죽지 않게 읽기 실패는 false
export async function isInstalled(): Promise<boolean> {
  const settings = await readSettings().catch((): ClaudeSettings => ({}));
  return hasHook(settings, 'Stop', HOOK_COMMAND);
}

export async function isShortcutInstalled(): Promise<boolean> {
  const settings = await readSettings().catch((): ClaudeSettings => ({}));
  return hasHook(settings, 'UserPromptSubmit', SHORTCUT_COMMAND);
}
