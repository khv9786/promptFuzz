import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import { mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';

// 실제 ~/.claude 보호 — homedir을 임시 경로로 교체
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const fakeHome = `${actual.tmpdir()}/promptfuzz-manager-${process.pid}-${Date.now()}`;
  return { ...actual, homedir: () => fakeHome };
});

import { homedir } from 'node:os';
import {
  CLAUDE_SETTINGS,
  HOOK_COMMAND,
  SettingsReadError,
  readSettings,
  installHook,
  uninstallHook,
  isInstalled,
} from '../src/hooks/manager.js';

const BACKUP = `${CLAUDE_SETTINGS}.promptfuzz.bak`;
const BROKEN = '{ "model": "opus", }';
const exists = (p: string) => access(p).then(() => true, () => false);

beforeEach(async () => {
  if (!CLAUDE_SETTINGS.includes('promptfuzz-manager-')) throw new Error('homedir 모킹 실패');
  await rm(homedir(), { recursive: true, force: true });
  await mkdir(`${homedir()}/.claude`, { recursive: true });
});

afterAll(async () => {
  await rm(homedir(), { recursive: true, force: true });
});

describe('settings.json 보호', () => {
  it('파일이 없거나 비어 있으면 {}', async () => {
    expect(await readSettings()).toEqual({});
    await writeFile(CLAUDE_SETTINGS, '  \n');
    expect(await readSettings()).toEqual({});
  });

  it('BOM이 있어도 읽는다', async () => {
    await writeFile(CLAUDE_SETTINGS, '﻿{"model":"opus"}');
    expect(await readSettings()).toEqual({ model: 'opus' });
  });

  it.each([BROKEN, '[]', 'null'])('읽을 수 없으면(%s) throw하고 원본을 보존한다', async (raw) => {
    await writeFile(CLAUDE_SETTINGS, raw);
    await expect(installHook()).rejects.toThrow(SettingsReadError);
    await expect(uninstallHook()).rejects.toThrow(SettingsReadError);
    expect(await readFile(CLAUDE_SETTINGS, 'utf-8')).toBe(raw);
    expect(await exists(BACKUP)).toBe(false);
  });

  it('읽을 수 없으면 isInstalled는 false', async () => {
    await writeFile(CLAUDE_SETTINGS, BROKEN);
    expect(await isInstalled()).toBe(false);
  });

  it('재설치는 기존 백업을 덮지 않는다', async () => {
    const original = '{"model":"opus"}';
    await writeFile(CLAUDE_SETTINGS, original);
    await installHook();
    const second = await installHook();

    expect(second.alreadyInstalled).toBe(true);
    expect(await readFile(BACKUP, 'utf-8')).toBe(original);
    expect((await readSettings()).hooks?.Stop?.[0]?.hooks?.[0]?.command).toBe(HOOK_COMMAND);
  });
});
