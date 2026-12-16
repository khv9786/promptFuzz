import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  hookAlreadyInstalled: false,
  shortcutInstalled: false,
}));

vi.mock('../src/hooks/manager.js', () => ({
  installHook: vi.fn(async () => ({ alreadyInstalled: hoisted.hookAlreadyInstalled })),
  isShortcutInstalled: vi.fn(async () => hoisted.shortcutInstalled),
}));
vi.mock('../src/state/storage.js', () => ({
  ensureDir: vi.fn(async () => {}),
}));
vi.mock('../src/state/onboarding.js', () => ({
  runOnboardingShave: vi.fn(async () => {}),
}));

import { installCommand } from '../src/commands/install.js';

describe('installCommand 단축어 안내', () => {
  let logs: string[];
  let spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logs = [];
    spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    });
  });

  afterEach(() => {
    spy.mockRestore();
  });

  it.each([
    { hook: false, shortcut: false, shown: true, name: '첫 설치 + 단축어 꺼짐' },
    { hook: true, shortcut: false, shown: true, name: '이미 설치 + 단축어 꺼짐' },
    { hook: false, shortcut: true, shown: false, name: '첫 설치 + 단축어 켜짐' },
    { hook: true, shortcut: true, shown: false, name: '이미 설치 + 단축어 켜짐' },
  ])('$name → 안내 $shown', async ({ hook, shortcut, shown }) => {
    hoisted.hookAlreadyInstalled = hook;
    hoisted.shortcutInstalled = shortcut;

    await installCommand();

    expect(logs.join('\n').includes('promptfuzz shortcut install')).toBe(shown);
  });
});
