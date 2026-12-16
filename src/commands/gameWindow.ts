import { spawn } from 'node:child_process';
import { basename, dirname } from 'node:path';

export interface LaunchSpec {
  command: string;
  args: string[];
  cwd: string;
}

/**
 * 미니게임을 새 콘솔 창에서 여는 명령. 현재는 Windows만 지원하고 그 외는 null.
 *
 * cwd는 반드시 CLI가 설치된 폴더 — cmd는 현재 폴더에서 실행 파일을 먼저 찾으므로
 * 사용자 프로젝트 폴더에서 열면 거기 심어진 node.bat 등이 실행될 수 있음.
 * 스크립트는 상대 파일명만 넘겨 한글·공백 경로의 따옴표 문제를 피함.
 */
export function gameLaunchSpec(platform: NodeJS.Platform, cliPath: string | undefined): LaunchSpec | null {
  if (platform !== 'win32' || !cliPath) return null;
  const script = basename(cliPath);
  if (!/^[\w.-]+$/.test(script)) return null;
  return {
    command: 'cmd.exe',
    args: ['/d', '/s', '/c', `"start "PromptFuzz" cmd /k node ${script} shave"`],
    cwd: dirname(cliPath),
  };
}

/** 새 창을 띄우고 기다리지 않는다. hook이 게임이 끝날 때까지 붙잡히면 안 됨. */
export function openWindow(spec: LaunchSpec): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(spec.command, spec.args, {
      cwd: spec.cwd,
      detached: true,
      stdio: 'ignore',
      windowsVerbatimArguments: true,
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
