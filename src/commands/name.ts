import { loadState } from '../state/storage.js';
import { setBuddyName, setUserName } from '../state/index.js';
import { buddyNameOf, userNameOf, isValidNewName, MAX_NAME_WIDTH } from '../state/buddyName.js';
import { theme } from '../ui/theme.js';

export type NameTarget = 'user' | 'buddy';

const LABEL: Record<NameTarget, string> = { user: '내 이름', buddy: '아이 이름' };

/** 이름을 바꾸고 안내 문구를 반환. */
export async function renameTarget(target: NameTarget, name: string): Promise<{ ok: boolean; message: string }> {
  const normalized = name.normalize('NFC');
  if (!isValidNewName(normalized)) {
    return {
      ok: false,
      message: theme.warning(`이름은 글자·숫자로 ${MAX_NAME_WIDTH}칸까지예요 (한글 ${MAX_NAME_WIDTH / 2}자, 영문 ${MAX_NAME_WIDTH}자).`),
    };
  }
  await (target === 'user' ? setUserName(normalized) : setBuddyName(normalized));
  return { ok: true, message: theme.success(`✓ ${LABEL[target]}: ${normalized}`) };
}

/** 예전 호환용: 아이 이름 변경. */
export const renameBuddy = (name: string) => renameTarget('buddy', name);

/** 현재 이름과 바꾸는 법 안내. */
export async function nameSummary(via: 'prompt' | 'cli' = 'prompt'): Promise<string> {
  const state = await loadState();
  return [
    `내 이름: ${userNameOf(state)}  ·  아이 이름: ${buddyNameOf(state)}`,
    via === 'cli'
      ? theme.dim('바꾸기: ') + theme.info('promptfuzz name --me 철수') + theme.dim('  /  ') + theme.info('promptfuzz name 콩이')
      : theme.dim('바꾸기: ') + theme.info('이름변경 당신 철수') + theme.dim('  /  ') + theme.info('이름변경 Claude 콩이'),
    theme.dim(`한글 ${MAX_NAME_WIDTH / 2}자·영문 ${MAX_NAME_WIDTH}자까지. 기본값(당신, Claude)을 쓰면 원래대로 돌아가요.`),
  ].join('\n');
}

export interface NameOptions {
  me?: boolean;
}

export async function nameCommand(name?: string, opts: NameOptions = {}): Promise<void> {
  if (name === undefined) {
    console.log(await nameSummary('cli'));
    return;
  }
  const { ok, message } = await renameTarget(opts.me ? 'user' : 'buddy', name);
  console.log(message);
  if (!ok) process.exitCode = 1;
}
