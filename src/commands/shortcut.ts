import { installShortcut, uninstallShortcut, isShortcutInstalled } from '../hooks/manager.js';
import { theme } from '../ui/theme.js';

export async function shortcutInstall(): Promise<void> {
  const { alreadyInstalled } = await installShortcut();
  if (alreadyInstalled) {
    console.log(theme.success('✓ 이미 켜져 있어요.'));
  } else {
    console.log(theme.success('✓ 입력창 단축어를 켰어요.'));
    console.log(theme.dim('  Claude Code를 새로 시작한 뒤 입력창에 쳐 보세요:'));
  }
  printShortcutList();
}

export function printShortcutList(): void {
  console.log('    ' + theme.info('면도') + theme.dim('      스트레칭 + 면도 게임 (Windows는 새 창, 그 외는 바로 면도)'));
  console.log('    ' + theme.info('수염') + theme.dim('      현재 수염 보기'));
  console.log('    ' + theme.info('시간') + theme.dim('      이번 주 Claude와 함께한 시간'));
  console.log('    ' + theme.info('내역') + theme.dim('      이번 주 수염이 자란 곳'));
  console.log('    ' + theme.info('이름변경') + theme.dim('  나·아이 이름 바꾸기 (이름변경 당신 철수 / 이름변경 Claude 콩이)'));
  console.log('    ' + theme.info('면도게임') + theme.dim('  미니게임을 새 창에서 (Windows)'));
  console.log(theme.dim('  정확히 이 말일 때만 동작하고, Claude에게는 전달되지 않습니다.'));
}

export async function shortcutUninstall(): Promise<void> {
  const { removed } = await uninstallShortcut();
  console.log(removed ? theme.success('✓ 입력창 단축어를 껐어요.') : theme.warning('켜져 있는 단축어가 없습니다.'));
}

export async function shortcutShow(): Promise<void> {
  console.log(`입력창 단축어: ${(await isShortcutInstalled()) ? '켜짐' : '꺼짐'}`);
  console.log(theme.dim('켜기: ') + theme.info('promptfuzz shortcut install'));
  console.log(theme.dim('끄기: ') + theme.info('promptfuzz shortcut uninstall'));
}
