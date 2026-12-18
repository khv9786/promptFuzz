import { installHooks } from '../hooks/manager.js';
import { ensureDir } from '../state/storage.js';
import { runOnboardingShave } from '../state/onboarding.js';
import { theme } from '../ui/theme.js';
import { printShortcutList } from './shortcut.js';

export async function installCommand(): Promise<void> {
  await ensureDir();

  try {
    const { hookAlreadyInstalled, shortcutAlreadyInstalled } = await installHooks();
    if (hookAlreadyInstalled) {
      if (shortcutAlreadyInstalled) {
        console.log(theme.warning('이미 설치되어 있습니다.'));
      } else {
        console.log(theme.success('✓ 입력창 단축어를 켰어요.'));
      }
      printShortcutGuide();
      return;
    }
    console.log(theme.success('✓ PromptFuzz가 Claude Code에 연결되었습니다.'));
    console.log(theme.dim('  ~/.claude/settings.json에 hook 2개(Stop, UserPromptSubmit)가 추가되었습니다.'));
    console.log();
    console.log(theme.info('🔒 PromptFuzz는 외부와 통신하지 않습니다.'));
    console.log(theme.dim('   모든 데이터는 이 컴퓨터에만 저장됩니다.'));
    console.log(theme.dim('   입력창 내용은 단축어인지 확인만 하고 저장하지 않습니다.'));
    console.log();

    await runOnboardingShave();

    printShortcutGuide();
  } catch (err) {
    console.error(theme.danger('설치 실패:'), err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

function printShortcutGuide(): void {
  console.log();
  console.log('  Claude Code를 새로 시작한 뒤 입력창에 쳐 보세요:');
  printShortcutList();
  console.log(theme.dim('  끄기: promptfuzz shortcut uninstall'));
}
