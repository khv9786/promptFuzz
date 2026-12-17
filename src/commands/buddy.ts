import { execFile } from 'node:child_process';
import { copyFile, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PROMPTFUZZ_DIR, ensureDir, writeFileAtomic } from '../state/storage.js';
import { theme } from '../ui/theme.js';

const MARKETPLACE = 'promptfuzz';
const PLUGIN = `promptfuzz-buddy@${MARKETPLACE}`;
/** 동작을 실측한 최소 Claude Code 버전. */
export const MIN_CLAUDE_VERSION = '2.1.351';

const markerFile = (): string => join(PROMPTFUZZ_DIR, 'buddy.json');

/** claude CLI 실행. 실패하면 reject. */
export type RunClaude = (args: string[]) => Promise<string>;

export function buddyDir(): string | null {
  const here = dirname(fileURLToPath(import.meta.url));
  // dist/cli.js 와 src/commands/buddy.ts 양쪽 기준
  for (const rel of ['../buddy', '../../buddy']) {
    const dir = join(here, rel);
    if (existsSync(join(dir, '.claude-plugin', 'marketplace.json'))) return dir;
  }
  return null;
}

export function claudeCommandLine(args: string[]): string {
  // cmd.exe가 따옴표 안에서도 해석하는 문자
  if (args.some((a) => /["%\r\n]/.test(a))) throw new Error('경로에 " 또는 % 가 있어 실행할 수 없어요.');
  return ['claude', ...args.map((a) => `"${a}"`)].join(' ');
}

const runClaude: RunClaude = (args) =>
  new Promise((resolve, reject) => {
    const done = (err: Error | null, stdout: string, stderr: string): void => {
      if (err) reject(new Error((stderr || stdout || err.message).trim()));
      else resolve(stdout);
    };
    if (process.platform !== 'win32') {
      execFile('claude', args, { timeout: 60_000 }, done);
      return;
    }
    // npm 설치본은 claude.cmd라 cmd 경유. 현재 폴더에 심어진 claude.bat 실행 방지
    execFile(
      process.env.ComSpec ?? 'cmd.exe',
      ['/d', '/s', '/c', `"${claudeCommandLine(args)}"`],
      {
        timeout: 60_000,
        windowsVerbatimArguments: true,
        env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' },
      },
      done,
    );
  });

export function isSupportedVersion(output: string): boolean {
  const found = /(\d+)\.(\d+)\.(\d+)/.exec(output);
  if (!found) return false;
  const have = found.slice(1, 4).map(Number);
  const need = MIN_CLAUDE_VERSION.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (have[i] !== need[i]) return have[i]! > need[i]!;
  }
  return true;
}

async function backupSettings(): Promise<void> {
  const settings = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'settings.json');
  if (existsSync(settings)) await copyFile(settings, `${settings}.promptfuzz-buddy.bak`);
}

async function unregister(run: RunClaude): Promise<string[]> {
  const failures: string[] = [];
  for (const args of [['plugin', 'uninstall', PLUGIN], ['plugin', 'marketplace', 'remove', MARKETPLACE]]) {
    await run(args).catch((err: Error) => {
      // 이미 없는 항목은 성공으로 봄
      if (!/not (found|installed)|no .*(found|installed)/i.test(err.message)) failures.push(err.message);
    });
  }
  return failures;
}

export async function buddyInstall(run: RunClaude = runClaude, dir: string | null = buddyDir()): Promise<void> {
  const fail = (msg: string): void => {
    console.error(theme.warning(msg));
    process.exitCode = 1;
  };
  if (!dir) return fail('buddy 파일을 찾지 못했어요. promptfuzz를 다시 설치해 주세요.');

  let version: string;
  try {
    version = await run(['--version']);
  } catch {
    return fail('Claude Code(claude 명령)를 찾지 못했어요. 아무것도 바꾸지 않았어요.');
  }
  if (!isSupportedVersion(version)) {
    return fail(`buddy는 Claude Code ${MIN_CLAUDE_VERSION} 이상에서 확인됐어요. 업데이트 후 다시 해 주세요. 아무것도 바꾸지 않았어요.`);
  }

  await backupSettings();
  // 이전 경로로 등록돼 있으면 새 경로로 교체
  await unregister(run);
  try {
    await run(['plugin', 'marketplace', 'add', dir]);
    await run(['plugin', 'install', PLUGIN]);
  } catch (err) {
    await unregister(run);
    return fail(`설치하지 못해서 되돌렸어요. ${(err as Error).message}`);
  }
  await ensureDir();
  await writeFileAtomic(markerFile(), JSON.stringify({ plugin: PLUGIN }));

  console.log(theme.success('✓ 아빠와 아이가 입력창 옆으로 이사 왔어요.'));
  console.log(theme.dim('  Claude Code를 새로 시작하면 보여요. /buddy 를 쓰고 있다면 먼저 꺼 주세요.'));
  console.log(theme.dim('  미리 보기: ') + theme.info('/fuzz-demo shave 5') + theme.dim('   끄기: ') + theme.info('promptfuzz buddy uninstall'));
}

export async function buddyUninstall(run: RunClaude = runClaude): Promise<void> {
  await backupSettings();
  const failures = await unregister(run);
  if (failures.length > 0) {
    console.error(theme.warning(`buddy를 다 제거하지 못했어요. ${failures.join(' / ')}`));
    process.exitCode = 1;
    return;
  }
  await unlink(markerFile()).catch(() => {});
  console.log(theme.success('✓ PromptFuzz buddy가 제거되었습니다.'));
}

/** uninstall·reset용. 설치한 적 없는 사용자에게는 claude를 실행하지 않음. */
export async function removeBuddyIfInstalled(run: RunClaude = runClaude): Promise<void> {
  if (existsSync(markerFile())) await buddyUninstall(run);
}
