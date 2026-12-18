import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  hookAlreadyInstalled: false,
  shortcutInstalled: false,
}));

vi.mock('../src/hooks/manager.js', () => ({
  installHooks: vi.fn(async () => ({
    hookAlreadyInstalled: hoisted.hookAlreadyInstalled,
    shortcutAlreadyInstalled: hoisted.shortcutInstalled,
  })),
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
    { hook: false, shortcut: false, name: '첫 설치' },
    { hook: true, shortcut: false, name: '기존 설치에 단축어 추가' },
    { hook: true, shortcut: true, name: '이미 모두 설치' },
  ])('$name → 단축어 목록 표시', async ({ hook, shortcut }) => {
    hoisted.hookAlreadyInstalled = hook;
    hoisted.shortcutInstalled = shortcut;

    await installCommand();

    const out = logs.join('\n');
    for (const word of ['면도', '수염', '시간', '내역']) expect(out).toContain(word);
  });
});
