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
  PROMPTFUZZ_STATUSLINE_COMMAND,
  SHORTCUT_COMMAND,
  installHook,
  installShortcut,
  installHooks,
  uninstallShortcut,
  isShortcutInstalled,
  uninstallAll,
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
    await expect(uninstallAll()).rejects.toThrow(SettingsReadError);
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

describe('uninstallAll (hook + 상태바)', () => {
  const ourStatusLine = { type: 'command', command: PROMPTFUZZ_STATUSLINE_COMMAND, padding: 0, refreshInterval: 2 };
  const otherHook = { matcher: '', hooks: [{ type: 'command', command: 'other-tool' }] };

  it('우리 hook과 상태바를 함께 제거하고 남의 설정은 보존한다', async () => {
    await writeFile(CLAUDE_SETTINGS, JSON.stringify({
      model: 'opus',
      hooks: { Stop: [otherHook, { hooks: [{ type: 'command', command: HOOK_COMMAND }] }] },
      statusLine: ourStatusLine,
    }));

    const result = await uninstallAll();
    const after = await readSettings();

    expect(result).toEqual({ hookRemoved: true, shortcutRemoved: false, statusLineRemoved: true });
    expect(after.model).toBe('opus');
    expect(after.hooks?.Stop).toEqual([otherHook]);
    expect(after.statusLine).toBeUndefined();
  });

  it('남의 statusLine은 건드리지 않는다', async () => {
    const other = { type: 'command', command: 'starship init' };
    await writeFile(CLAUDE_SETTINGS, JSON.stringify({ statusLine: other }));

    const result = await uninstallAll();

    expect(result).toEqual({ hookRemoved: false, shortcutRemoved: false, statusLineRemoved: false });
    expect((await readSettings()).statusLine).toEqual(other);
    expect(await exists(BACKUP)).toBe(false); // 바뀐 게 없으면 백업도 쓰기도 없음
  });

  it('백업은 두 가지를 지우기 전의 원본이다 (두 번째 백업이 덮어쓰지 않음)', async () => {
    const original = JSON.stringify({
      hooks: { Stop: [{ hooks: [{ type: 'command', command: HOOK_COMMAND }] }] },
      statusLine: ourStatusLine,
    });
    await writeFile(CLAUDE_SETTINGS, original);

    await uninstallAll();

    expect(await readFile(BACKUP, 'utf-8')).toBe(original);
  });

  it('settings.json이 없으면 아무것도 하지 않는다', async () => {
    expect(await uninstallAll()).toEqual({ hookRemoved: false, shortcutRemoved: false, statusLineRemoved: false });
    expect(await exists(CLAUDE_SETTINGS)).toBe(false);
  });

  it('상태바만 설치돼 있어도 제거한다', async () => {
    await writeFile(CLAUDE_SETTINGS, JSON.stringify({ statusLine: ourStatusLine }));
    expect(await uninstallAll()).toEqual({ hookRemoved: false, shortcutRemoved: false, statusLineRemoved: true });
    expect((await readSettings()).statusLine).toBeUndefined();
  });

  it('단축어 hook도 함께 제거한다', async () => {
    await installHook();
    await installShortcut();
    expect(await uninstallAll()).toEqual({ hookRemoved: true, shortcutRemoved: true, statusLineRemoved: false });
    expect((await readSettings()).hooks).toBeUndefined();
  });
});

describe('입력창 단축어 hook', () => {
  const otherPromptHook = { hooks: [{ type: 'command', command: 'other-prompt-tool' }] };

  it('UserPromptSubmit에 추가하고 기존 hook은 보존한다', async () => {
    await writeFile(CLAUDE_SETTINGS, JSON.stringify({ hooks: { UserPromptSubmit: [otherPromptHook] } }));

    expect(await installShortcut()).toEqual({ alreadyInstalled: false });

    expect((await readSettings()).hooks?.UserPromptSubmit).toEqual([
      otherPromptHook,
      { hooks: [{ type: 'command', command: SHORTCUT_COMMAND }] },
    ]);
    expect(await isShortcutInstalled()).toBe(true);
    expect(await isInstalled()).toBe(false); // Stop hook과 별개 (옵트인)
  });

  it('재설치는 중복 추가하지 않는다', async () => {
    await installShortcut();
    expect(await installShortcut()).toEqual({ alreadyInstalled: true });
    expect((await readSettings()).hooks?.UserPromptSubmit).toHaveLength(1);
  });

  it('제거는 우리 것만 지운다', async () => {
    await writeFile(CLAUDE_SETTINGS, JSON.stringify({ hooks: { UserPromptSubmit: [otherPromptHook] } }));
    await installShortcut();

    expect(await uninstallShortcut()).toEqual({ removed: true });
    expect((await readSettings()).hooks?.UserPromptSubmit).toEqual([otherPromptHook]);
    expect(await uninstallShortcut()).toEqual({ removed: false });
  });

  it('깨진 settings.json에는 쓰지 않는다', async () => {
    await writeFile(CLAUDE_SETTINGS, BROKEN);
    await expect(installShortcut()).rejects.toThrow(SettingsReadError);
    await expect(uninstallShortcut()).rejects.toThrow(SettingsReadError);
    expect(await readFile(CLAUDE_SETTINGS, 'utf-8')).toBe(BROKEN);
  });
});

describe('installHooks (Stop + 단축어)', () => {
  it('두 hook을 함께 넣고 백업은 원본을 유지한다', async () => {
    const original = '{"model":"opus"}';
    await writeFile(CLAUDE_SETTINGS, original);

    expect(await installHooks()).toEqual({ hookAlreadyInstalled: false, shortcutAlreadyInstalled: false });
    expect(await installHooks()).toEqual({ hookAlreadyInstalled: true, shortcutAlreadyInstalled: true });

    expect(await isInstalled()).toBe(true);
    expect(await isShortcutInstalled()).toBe(true);
    expect(await readFile(BACKUP, 'utf-8')).toBe(original);
  });
});
