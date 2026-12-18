import { loadState } from '../state/storage.js';
import { setBuddyName } from '../state/index.js';
import { buddyNameOf, isValidBuddyName, MAX_NAME_WIDTH } from '../state/buddyName.js';
import { theme } from '../ui/theme.js';

/** 이름을 바꾸고 안내 문구를 반환. */
export async function renameBuddy(name: string): Promise<{ ok: boolean; message: string }> {
  const normalized = name.normalize('NFC');
  if (!isValidBuddyName(normalized)) {
    return {
      ok: false,
      message: theme.warning(`이름은 글자·숫자로 ${MAX_NAME_WIDTH}칸까지예요 (한글 5자, 영문 10자).`),
    };
  }
  await setBuddyName(normalized);
  return { ok: true, message: theme.success(`✓ 아이 이름: ${normalized}`) };
}

export async function nameCommand(name?: string): Promise<void> {
  if (name === undefined) {
    console.log(`아이 이름: ${buddyNameOf(await loadState())}`);
    console.log(theme.dim('바꾸기: ') + theme.info('promptfuzz name <이름>'));
    return;
  }
  const { ok, message } = await renameBuddy(name);
  console.log(message);
  if (!ok) process.exitCode = 1;
}
