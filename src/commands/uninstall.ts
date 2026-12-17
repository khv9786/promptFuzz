import { uninstallAll } from '../hooks/manager.js';
import { removeBuddyIfInstalled } from './buddy.js';
import { theme } from '../ui/theme.js';

export async function uninstallCommand(): Promise<void> {
  try {
    await removeBuddyIfInstalled();
    const { hookRemoved, shortcutRemoved, statusLineRemoved } = await uninstallAll();
    if (!hookRemoved && !shortcutRemoved && !statusLineRemoved) {
      console.log(theme.warning('설치된 hook이나 상태바가 없습니다.'));
      return;
    }
    if (hookRemoved) console.log(theme.success('✓ PromptFuzz hook이 제거되었습니다.'));
    if (shortcutRemoved) console.log(theme.success('✓ PromptFuzz 입력창 단축어가 제거되었습니다.'));
    if (statusLineRemoved) console.log(theme.success('✓ PromptFuzz 상태바가 제거되었습니다.'));
    console.log(theme.dim('  ~/.promptfuzz/는 그대로 두었습니다. 완전 삭제하려면 promptfuzz reset 하세요.'));
  } catch (err) {
    console.error(theme.danger('제거 실패:'), err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}
