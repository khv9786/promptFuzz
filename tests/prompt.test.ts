import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { mkdir, writeFile, rm } from 'node:fs/promises';

// 실제 파서·storage를 임시 홈에서 검증 (~/.claude, ~/.promptfuzz 미접촉)
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>();
  const fakeHome = `${actual.tmpdir()}/promptfuzz-prompt-${process.pid}-${Date.now()}`;
  return { ...actual, homedir: () => fakeHome };
});

import { homedir } from 'node:os';
import { PROMPTFUZZ_DIR, STATE_FILE, loadState } from '../src/state/storage.js';
import { CLAUDE_PROJECTS_DIR } from '../src/parser/index.js';
import { matchShortcut, matchRename, promptCommand } from '../src/commands/prompt.js';
import { gameLaunchSpec } from '../src/commands/gameWindow.js';
import { dirname, join } from 'node:path';

const PROJECT = `${CLAUDE_PROJECTS_DIR}/p1`;

let logs: string[];
let spy: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  if (!PROMPTFUZZ_DIR.includes('promptfuzz-prompt-')) throw new Error('homedir 모킹 실패');
  await rm(homedir(), { recursive: true, force: true });
  await mkdir(PROJECT, { recursive: true });
  await loadState();
  logs = [];
  spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  spy.mockRestore();
});

afterAll(async () => {
  await rm(homedir(), { recursive: true, force: true });
});

async function grow(tokens: number): Promise<void> {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    message: { id: 'm1', usage: { input_tokens: tokens, output_tokens: 0 } },
  });
  await writeFile(`${PROJECT}/sess-a.jsonl`, line + '\n');
}

async function* stdin(raw: string): AsyncGenerator<string> {
  yield raw;
}

// 기본은 창을 못 여는 플랫폼 — 테스트 중 실제 게임 창 방지
const send = (
  prompt: string,
  platform: NodeJS.Platform = 'linux',
  open: () => Promise<void> = async () => {},
) => promptCommand({ input: stdin(JSON.stringify({ prompt })), platform, open });

function blockedReason(): string {
  expect(logs).toHaveLength(1);
  const out = JSON.parse(logs[0]!) as { decision: string; reason: string };
  expect(out.decision).toBe('block');
  return out.reason;
}

describe('matchShortcut', () => {
  it.each([
    ['면도', 'shave'],
    ['  면도\n', 'shave'],
    ['면도'.normalize('NFD'), 'shave'], // macOS 조합형 한글
    ['수염', 'status'],
    ['시간', 'time'],
    ['내역', 'breakdown'],
    ['면도게임', 'game'],
    ['면도 게임', 'game'],
  ])('%j → %s', (input, expected) => {
    expect(matchShortcut(input)).toBe(expected);
  });

  it.each(['', '면도 기능 고쳐줘', '면도게임 만들어줘', '면도해줘', '수염이 안 자라', '시간 계산 고쳐줘', '면도\n그리고 테스트 돌려', 'shave', 'toString', 'constructor'])(
    '%j → 통과',
    (input) => {
      expect(matchShortcut(input)).toBeNull();
    },
  );
});

describe('promptCommand', () => {
  it('단축어가 아니면 아무것도 출력하지 않는다', async () => {
    await send('면도 기능 고쳐줘');
    expect(logs).toEqual([]);
  });

  it.each(['', 'not json', 'null', '{}', '{"prompt":42}'])('잘못된 stdin(%j)은 통과', async (raw) => {
    await promptCommand({ input: stdin(raw) });
    expect(logs).toEqual([]);
  });

  it('Windows의 "면도"는 게임 창을 열고 여기서는 면도하지 않는다', async () => {
    await grow(400_000);
    const open = vi.fn(async () => {});

    await send('면도', 'win32', open);

    expect(open).toHaveBeenCalledTimes(1);
    expect(blockedReason()).toContain('게임 창을 열었어요');
    expect((await loadState()).shaveHistory).toHaveLength(0);
  });

  it('창 열기에 실패하면 "면도"는 그 자리에서 면도한다', async () => {
    await grow(400_000);

    await send('면도', 'win32', async () => {
      throw new Error('spawn 실패');
    });

    expect(blockedReason()).toContain('매끈해졌어요');
    expect((await loadState()).shaveHistory).toHaveLength(1);
  });

  it('창을 못 여는 OS의 "면도"는 수염을 리셋하고 스트레칭 카드를 reason으로 보여준다', async () => {
    await grow(400_000);

    await send('면도');

    const reason = blockedReason();
    expect(reason).toContain('매끈해졌어요');
    expect(reason).toContain('( =_= )'); // 면도 직전(북슬북슬) 얼굴
    expect(reason).toContain('🧘');
    const state = await loadState();
    expect(state.cumulativeTokens).toBe(0);
    expect(state.shaveHistory).toHaveLength(1);
    expect(state.stretchCardsShown).toHaveLength(1);
  });

  it('이미 매끈하면 면도 이력 없이 카드만', async () => {
    await send('면도');

    expect(blockedReason()).toContain('이미 매끈해요');
    const state = await loadState();
    expect(state.shaveHistory).toHaveLength(0);
    expect(state.stretchCardsShown).toHaveLength(1);
  });

  it('"수염"은 상태만 보여주고 면도하지 않는다', async () => {
    await grow(400_000);

    await send('수염');

    expect(blockedReason()).toContain('400,000');
    const state = await loadState();
    expect(state.cumulativeTokens).toBe(400_000);
    expect(state.shaveHistory).toHaveLength(0);
  });

  it('"시간"은 이번 주 활동을 보여주고 면도하지 않는다', async () => {
    await grow(400_000);

    await send('시간');

    expect(blockedReason()).toContain('Claude와 함께한 시간');
    expect((await loadState()).shaveHistory).toHaveLength(0);
  });

  it('"내역"은 이번 주 내역을 보여주고 면도하지 않는다', async () => {
    await grow(400_000);

    await send('내역');

    expect(blockedReason()).toContain('400K');
    expect((await loadState()).shaveHistory).toHaveLength(0);
  });

  it('"아이이름 콩이"는 이름을 저장하고 "수염" 화면에 반영한다', async () => {
    await send('아이이름 콩이');
    expect(blockedReason()).toContain('콩이');
    expect((await loadState()).buddyName).toBe('콩이');

    logs.length = 0;
    await send('수염');
    expect(blockedReason()).toContain('콩이');

    logs.length = 0;
    await send('아이이름 Claude');
    expect((await loadState()).buddyName).toBeUndefined();
  });

  it('규칙에 어긋난 이름은 저장하지 않고 안내한다', async () => {
    await send('아이이름 아주아주긴이름');
    expect(blockedReason()).toContain('8칸');
    expect((await loadState()).buddyName).toBeUndefined();

    logs.length = 0;
    await send('이름변경 당신 다섯글자요');
    expect(blockedReason()).toContain('8칸');
    expect((await loadState()).userName).toBeUndefined();
  });

  it('"이름변경 당신 철수"는 내 이름을 저장하고 "수염" 화면의 라벨에 반영한다', async () => {
    await send('이름변경 당신 철수');
    expect(blockedReason()).toContain('내 이름: 철수');
    expect((await loadState()).userName).toBe('철수');

    logs.length = 0;
    await send('수염');
    expect(blockedReason()).toContain('철수');
    expect(blockedReason()).not.toContain('당신');

    logs.length = 0;
    await send('이름변경 당신 당신');
    expect((await loadState()).userName).toBeUndefined();
  });

  it('"이름변경 Claude 콩이"는 아이 이름을 바꾼다 (Claude 대소문자 무관)', async () => {
    await send('이름변경 claude 콩이');
    expect((await loadState()).buddyName).toBe('콩이');
    expect((await loadState()).userName).toBeUndefined();
  });

  it('"이름변경"만 치면 현재 이름과 바꾸는 법을 보여준다', async () => {
    await send('이름변경');
    expect(blockedReason()).toContain('내 이름: 당신');
    expect(blockedReason()).toContain('이름변경 당신');
  });

  it.each([
    '아이이름', '아이이름 컬럼 추가해줘', '아이이름을 바꿔줘',
    '이름변경 기능 추가해줘', '이름변경 당신 철수 님', '이름변경 아빠 철수', '이름변경을 고쳐줘',
  ])('%j 는 통과', (input) => {
    expect(matchRename(input)).toBeNull();
  });

  it('내부 오류(손상된 state)면 막지 않고 통과시킨다', async () => {
    await writeFile(STATE_FILE, '{broken');
    await send('면도');
    expect(logs).toEqual([]);
  });

  const sendGame = (platform: NodeJS.Platform, open: () => Promise<void>) =>
    promptCommand({ input: stdin(JSON.stringify({ prompt: '면도게임' })), platform, open });

  it('"면도게임"은 창을 열고 안내만 한다 (면도는 게임이 한다)', async () => {
    await grow(400_000);
    const open = vi.fn(async () => {});

    await sendGame('win32', open);

    expect(open).toHaveBeenCalledTimes(1);
    expect(blockedReason()).toContain('게임 창을 열었어요');
    expect((await loadState()).shaveHistory).toHaveLength(0);
  });

  it('Windows가 아니면 창을 열지 않고 대안을 안내한다', async () => {
    const open = vi.fn(async () => {});

    await sendGame('darwin', open);

    expect(open).not.toHaveBeenCalled();
    expect(blockedReason()).toContain('promptfuzz shave');
  });

  it('창 열기에 실패하면 열었다고 말하지 않고 통과시킨다', async () => {
    await sendGame('win32', async () => {
      throw new Error('spawn 실패');
    });
    expect(logs).toEqual([]);
  });
});

describe('gameLaunchSpec', () => {
  const cli = join('/opt', 'node_modules', 'promptfuzz', 'dist', 'cli.js');

  it('CLI가 설치된 폴더에서 연다 (프로젝트 폴더의 node.bat 등 실행 방지)', () => {
    const spec = gameLaunchSpec('win32', cli);
    expect(spec?.cwd).toBe(dirname(cli));
    expect(spec?.args.join(' ')).toContain('node cli.js shave');
  });

  it.each(['darwin', 'linux'] as const)('%s → null', (platform) => {
    expect(gameLaunchSpec(platform, cli)).toBeNull();
  });

  it('경로를 모르거나 파일명에 셸 특수문자가 있으면 null', () => {
    expect(gameLaunchSpec('win32', undefined)).toBeNull();
    expect(gameLaunchSpec('win32', join('/opt', 'a & calc.js'))).toBeNull();
  });
});
