import { Command } from 'commander';
import chalk from 'chalk';
import pkg from '../package.json';
import { installCommand } from './commands/install.js';
import { uninstallCommand } from './commands/uninstall.js';
import { statusCommand } from './commands/status.js';
import { shaveCommand } from './commands/shave.js';
import { tickCommand } from './commands/tick.js';
import { configCommand } from './commands/config.js';
import { logCommand } from './commands/log.js';
import { resetCommand } from './commands/reset.js';
import { infoCommand } from './commands/info.js';
import { nameCommand } from './commands/name.js';
import { statsCommand } from './commands/stats.js';
import { timeCommand } from './commands/time.js';
import { buddyInstall, buddyUninstall } from './commands/buddy.js';
import { statuslineInstall, statuslineUninstall, statuslineShow } from './commands/statusLine.js';
import { promptCommand } from './commands/prompt.js';
import { shortcutInstall, shortcutUninstall, shortcutShow } from './commands/shortcut.js';

// 인자 없이 'promptfuzz'만 실행된 경우 환영 메시지 후 종료.
// --help / -h / 서브커맨드는 commander에 그대로 위임.
if (process.argv.length === 2) {
  printWelcome();
  process.exit(0);
}

// `--info`를 전역 플래그로도 지원 (info 서브커맨드와 동일).
if (process.argv.includes('--info')) {
  await infoCommand();
  process.exit(0);
}

function printWelcome(): void {
  const lines = [
    chalk.cyan.bold('🧔 PromptFuzz') + chalk.cyan(' — 아빠 수염이 따가워지면, 쉴 시간이에요'),
    '',
    '  ' + chalk.bold('promptfuzz status') + chalk.dim('       오늘의 수염 보기'),
    '  ' + chalk.bold('promptfuzz shave') + chalk.dim('        면도하고 스트레칭'),
    '  ' + chalk.bold('promptfuzz install') + chalk.dim('      Claude Code에 연결'),
    '  ' + chalk.bold('promptfuzz --help') + chalk.dim('       전체 명령 보기'),
    '',
    '  ' + chalk.dim("처음이신가요? ") + chalk.cyan("'promptfuzz install'") + chalk.dim('부터 시작하세요.'),
  ];
  console.log(lines.join('\n'));
}

const program = new Command();

program
  .name('promptfuzz')
  .description('아빠 수염이 따가워지면, 쉴 시간이에요 — Claude Code 휴식 토이')
  .version(pkg.version);

program
  .command('install')
  .description('Claude Code에 PromptFuzz hook을 설치합니다')
  .action(installCommand);

program
  .command('uninstall')
  .description('PromptFuzz hook, 단축어, 상태바를 제거합니다 (~/.promptfuzz/는 유지)')
  .action(uninstallCommand);

program
  .command('prompt')
  .description('[내부 전용] 입력창 단축어 hook이 호출하는 명령')
  .action(() => promptCommand());

const shortcut = program
  .command('shortcut')
  .description('Claude Code 입력창 단축어(면도, 수염, 시간)를 켜거나 끕니다')
  .action(() => shortcutShow());

shortcut
  .command('install')
  .description('입력창에서 "면도", "수염", "시간"을 쓸 수 있게 합니다')
  .action(() => shortcutInstall());

shortcut
  .command('uninstall')
  .description('입력창 단축어를 끕니다')
  .action(() => shortcutUninstall());

program
  .command('name [name]')
  .description('캐릭터 이름을 보거나 바꿉니다 (기본: 아이, --me: 내 이름)')
  .option('--me', '아이 대신 내 이름(당신)을 바꿉니다')
  .action((name, opts) => nameCommand(name, opts));

program
  .command('status')
  .description('현재 수염 상태를 보여줍니다')
  .option('--json', 'JSON으로 출력')
  .option('--line', '[내부 전용] 상태바가 호출하는 한 줄 출력')
  .action((opts) => statusCommand(opts));

program
  .command('shave')
  .description('면도하고 스트레칭 카드를 받습니다')
  .action(shaveCommand);

program
  .command('tick')
  .description('[내부 전용] Hook이 호출하는 갱신 명령')
  .action(tickCommand);

program
  .command('config')
  .description('임계치 프로필을 보거나 변경합니다')
  .option('--threshold [profile]', '프로필 변경 (light|medium|heavy|extreme)')
  .option('--quiet-hours <range>', '알림 침묵 시간대 설정 (예: 23-07, 해제: off)')
  .option('--compact-hint <tokens>', 'compact 안내 임계값 (예: 150k, 끄기: off, 기본값: default)')
  .option('--json', 'JSON으로 출력')
  .action((opts) => configCommand(opts));

program
  .command('log')
  .description('일자별 활동 로그를 잔디로 봅니다')
  .option('--days <n>', '최근 N일 (최대 90)')
  .option('--json', 'JSON으로 출력')
  .action((opts) => logCommand(opts));

program
  .command('time')
  .description('이번 주 Claude와 함께한 시간과 토큰을 봅니다')
  .option('--json', 'JSON으로 출력')
  .action((opts) => timeCommand(opts));

program
  .command('reset')
  .description('모든 데이터 + hook을 완전히 초기화합니다')
  .option('-y, --yes', '확인 없이 진행 (비대화형/자동화용)')
  .action((opts) => resetCommand(opts));

program
  .command('info')
  .description('진단용 환경 정보를 출력합니다 (--info 와 동일)')
  .option('--json', 'JSON으로 출력 (경로 제외, 공유 안전)')
  .action((opts) => infoCommand(opts));

program
  .command('stats')
  .description('회고용 통계 요약을 봅니다')
  .option('--days <n>', '분석 기간 (최대 90)')
  .option('--json', 'JSON으로 출력')
  .action((opts) => statsCommand(opts));

const statusline = program
  .command('statusline')
  .description('Claude Code 상태바 설정을 보거나 변경합니다')
  .action(() => statuslineShow());

statusline
  .command('install')
  .description('상태바에 PromptFuzz(브랜치·사용량·compact 안내)를 추가합니다 (기존 설정은 확인 후 백업)')
  .option('-y, --yes', '확인 없이 진행 (비대화형/자동화용)')
  .action((opts) => statuslineInstall(opts));

statusline
  .command('uninstall')
  .description('상태바에서 PromptFuzz를 제거합니다')
  .action(() => statuslineUninstall());

const buddy = program
  .command('buddy')
  .description('입력창 옆 애니메이션 캐릭터를 설치하거나 제거합니다 (install / uninstall)')
  .action(() => buddy.help());

buddy
  .command('install')
  .description('Claude Code 입력창 옆에 아빠와 아이를 띄웁니다')
  .action(() => buddyInstall());

buddy
  .command('uninstall')
  .description('입력창 옆 캐릭터를 제거합니다')
  .action(() => buddyUninstall());

// 예상된 실패(손상 파일·lock 대기)는 스택 없이 메시지만
const EXPECTED_ERRORS = new Set(['StateCorruptError', 'StateLockBusyError', 'SettingsReadError']);

program.parseAsync().catch((err) => {
  if (err instanceof Error && EXPECTED_ERRORS.has(err.name)) {
    console.error(chalk.red(err.message));
  } else {
    console.error('Unexpected error:', err);
  }
  process.exit(1);
});
