import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const fakeHome = `${actual.tmpdir()}/promptfuzz-buddy-${process.pid}-${Date.now()}`;
  return { ...actual, homedir: () => fakeHome };
});

import { homedir } from 'node:os';
import {
  buddyInstall,
  buddyUninstall,
  removeBuddyIfInstalled,
  isSupportedVersion,
  claudeCommandLine,
} from '../src/commands/buddy.js';
import { PROMPTFUZZ_DIR } from '../src/state/storage.js';
import { chatLine, columnsOf, dadLines, detect, framesOf, parseSnapshot, STAGES, whoClicked } from '../buddy/plugin/hooks/scenes.js';

const marker = () => join(PROMPTFUZZ_DIR, 'buddy.json');
let calls: string[];
const runner =
  (failOn?: string, version = '2.1.351 (Claude Code)') =>
  async (args: string[]): Promise<string> => {
    const line = args.join(' ');
    calls.push(line);
    if (failOn && line.startsWith(failOn)) throw new Error('boom');
    return args[0] === '--version' ? version : '';
  };

beforeEach(async () => {
  if (!PROMPTFUZZ_DIR.includes('promptfuzz-buddy-')) throw new Error('homedir 모킹 실패');
  vi.stubEnv('CLAUDE_CONFIG_DIR', join(homedir(), '.claude'));
  await rm(homedir(), { recursive: true, force: true });
  calls = [];
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  process.exitCode = 0;
});

afterAll(async () => {
  await rm(homedir(), { recursive: true, force: true });
});

describe('buddy install / uninstall', () => {
  it('등록 후 설치하고 표식을 남긴다', async () => {
    await buddyInstall(runner(), '/pkg/buddy');
    expect(calls).toContain('plugin marketplace add /pkg/buddy');
    expect(calls[calls.length - 1]).toBe('plugin install promptfuzz-buddy@promptfuzz');
    expect(existsSync(marker())).toBe(true);
  });

  it('미지원 버전이면 아무것도 바꾸지 않는다', async () => {
    await buddyInstall(runner(undefined, '2.0.9'), '/pkg/buddy');
    expect(calls).toEqual(['--version']);
    expect(process.exitCode).toBe(1);
  });

  it('claude가 없으면 아무것도 바꾸지 않는다', async () => {
    await buddyInstall(runner('--version'), '/pkg/buddy');
    expect(calls).toEqual(['--version']);
  });

  it('설치 단계 실패 시 marketplace까지 되돌린다', async () => {
    await buddyInstall(runner('plugin install'), '/pkg/buddy');
    expect(calls.slice(-2)).toEqual([
      'plugin uninstall promptfuzz-buddy@promptfuzz',
      'plugin marketplace remove promptfuzz',
    ]);
    expect(existsSync(marker())).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  it('제거 실패 시 표식을 남겨 재시도할 수 있게 한다', async () => {
    await buddyInstall(runner(), '/pkg/buddy');
    await buddyUninstall(runner('plugin marketplace remove'));
    expect(existsSync(marker())).toBe(true);
  });

  it('설치한 적 없으면 claude를 부르지 않는다', async () => {
    await removeBuddyIfInstalled(runner());
    expect(calls).toEqual([]);
  });

  it('설치했다면 uninstall·reset 경로에서 제거한다', async () => {
    await buddyInstall(runner(), '/pkg/buddy');
    calls = [];
    await removeBuddyIfInstalled(runner());
    expect(calls).toEqual(['plugin uninstall promptfuzz-buddy@promptfuzz', 'plugin marketplace remove promptfuzz']);
    expect(existsSync(marker())).toBe(false);
  });
});

describe('보조 함수', () => {
  it.each([
    ['2.1.351 (Claude Code)', true],
    ['2.2.0', true],
    ['3.0.0', true],
    ['2.1.350', false],
    ['garbage', false],
  ])('%s → %s', (v, ok) => {
    expect(isSupportedVersion(v)).toBe(ok);
  });

  it('한글·공백 경로는 따옴표로 감싼다', () => {
    expect(claudeCommandLine(['plugin', 'C:\\김 현빈\\buddy'])).toBe('claude "plugin" "C:\\김 현빈\\buddy"');
  });

  it.each(['a"b', 'a%PATH%b'])('%s 는 거부', (arg) => {
    expect(() => claudeCommandLine([arg])).toThrow();
  });
});

describe('scenes', () => {
  const s = (stage: (typeof STAGES)[number], shavedAt = 'a') => ({ stage, shavedAt, name: 'Claude', me: '당신', tokens: 0 });

  it('단계 상승은 grow', () => {
    expect(detect(s('bushy'), s('hermit'))?.scene).toBe('grow');
  });
  it('새 면도 기록은 직전 단계부터 shave', () => {
    expect(detect(s('rugged'), s('smooth', 'b'))).toEqual({ scene: 'shave', from: 'rugged', to: 'smooth', frame: 0 });
  });
  it('면도 없는 하락과 매끈한 채 면도는 재생 안 함', () => {
    expect(detect(s('rugged'), s('bushy'))).toBeNull();
    expect(detect(s('smooth'), s('smooth', 'b'))).toBeNull();
  });
  it.each([0, 0.5, 0.999])('클릭 30번은 겹치지 않고 31번째는 null (random %s)', (random) => {
    const said: string[] = [];
    for (let i = 0; i < 30; i++) said.push(chatLine(said, random)!);
    expect(new Set(said).size).toBe(30);
    expect(chatLine(said, random)).toBeNull();
  });
  it('삐침 애니메이션에 안내 멘트가 있다', () => {
    const says = framesOf({ scene: 'bored', from: 'bushy', to: 'bushy' }).map((f) => f.say);
    expect(says).toContain('할 거 없으시구나');
  });
  it('깨진 state.json은 null', () => {
    expect(parseSnapshot('{oops')).toBeNull();
  });
  it('buddyName을 읽고 규칙에 어긋나면 Claude', () => {
    const read = (buddyName: unknown) => parseSnapshot(JSON.stringify({ currentStage: 'smooth', buddyName }))?.name;
    expect(read('콩이')).toBe('콩이');
    for (const bad of [undefined, 3, '두 단어', '여섯글자이름', 'a\u001b[31m']) expect(read(bad)).toBe('Claude');
  });
  it('userName을 읽고 없거나 규칙에 어긋나면 당신', () => {
    const read = (userName: unknown) => parseSnapshot(JSON.stringify({ currentStage: 'smooth', userName }))?.me;
    expect(read('철수')).toBe('철수');
    for (const bad of [undefined, 3, '두 단어', '여섯글자이름', 'a\u001b[31m']) expect(read(bad)).toBe('당신');
  });
  it('아빠 말풍선은 단계명+아이콘과 면도 이후 누적 토큰 두 줄', () => {
    expect(dadLines({ stage: 'bushy', tokens: 120_000 })).toEqual(['북슬북슬 하다. 🧔', '면도 후 120K 사용.']);
    expect(dadLines({ stage: 'smooth', tokens: 0 })).toEqual(['매끈 하다. 🙂', '면도 후 0 사용.']);
    expect(dadLines({ stage: 'hermit', tokens: 28_800_000 })[1]).toBe('면도 후 28.8M 사용.');
  });
  it('말풍선은 한 줄이고 24칸 말풍선 안에 들어간다', () => {
    for (const stage of STAGES) {
      for (const line of dadLines({ stage, tokens: 28_800_000 })) expect(columnsOf(line) + 4).toBeLessThanOrEqual(24);
    }
  });
  it('whoClicked: 중첩돼도 who를 찾고 못 찾으면 kid', () => {
    expect(whoClicked({ message: { click: true, who: 'dad' } })).toBe('dad');
    expect(whoClicked({ data: { payload: { who: 'kid' } } })).toBe('kid');
    for (const bad of [undefined, null, 'x', {}, { who: 'mom' }]) expect(whoClicked(bad)).toBe('kid');
  });
  it('cumulativeTokens를 읽고 없거나 이상하면 0', () => {
    const read = (cumulativeTokens: unknown) =>
      parseSnapshot(JSON.stringify({ currentStage: 'bushy', cumulativeTokens }))?.tokens;
    expect(read(450_000)).toBe(450_000);
    for (const bad of [undefined, '9', -1, null]) expect(read(bad)).toBe(0);
  });
  it('모든 단계의 면도가 매끈으로 끝난다', () => {
    for (const from of STAGES.slice(1)) {
      expect(framesOf({ scene: 'shave', from, to: 'smooth' }).at(-1)?.chin).toBe(' \\___/ *');
    }
  });
});
