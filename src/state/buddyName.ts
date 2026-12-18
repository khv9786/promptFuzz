/** 아이 캐릭터 이름 규칙 (buddy 플러그인 scenes.ts와 동일 기준). */
import { visualWidth } from '../ui/duo.js';

export const DEFAULT_BUDDY_NAME = 'Claude';
export const MAX_NAME_WIDTH = 10;

export function isValidBuddyName(name: unknown): name is string {
  return typeof name === 'string' && /^[\p{L}\p{N}_-]+$/u.test(name) && visualWidth(name) <= MAX_NAME_WIDTH;
}

export function buddyNameOf(state: { buddyName?: unknown }): string {
  return isValidBuddyName(state.buddyName) ? state.buddyName : DEFAULT_BUDDY_NAME;
}
