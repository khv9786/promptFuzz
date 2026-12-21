/** 캐릭터 이름 규칙 (buddy 플러그인 scenes.ts와 동일 기준). */
import { visualWidth } from '../ui/duo.js';

export const DEFAULT_BUDDY_NAME = 'Claude';
export const DEFAULT_USER_NAME = '당신';
// 새 이름 입력 한도: 한글 4자 / 영문 8자. buddy 라벨(12칸 Client)과 duo 블록(18칸)에 여유 있게 들어감
export const MAX_NAME_WIDTH = 8;
// 예전 한도(10칸)로 저장된 이름은 읽을 때 계속 인정 (state.json 비호환 변경 금지)
export const LEGACY_MAX_NAME_WIDTH = 10;

const NAME_PATTERN = /^[\p{L}\p{N}_-]+$/u;

const isNameWithin = (name: unknown, max: number): name is string =>
  typeof name === 'string' && NAME_PATTERN.test(name) && visualWidth(name) <= max;

/** 새로 입력받는 이름 검사. */
export function isValidNewName(name: unknown): name is string {
  return isNameWithin(name, MAX_NAME_WIDTH);
}

/** 저장된 값 검사. 예전 한도까지 허용. */
export function isValidBuddyName(name: unknown): name is string {
  return isNameWithin(name, LEGACY_MAX_NAME_WIDTH);
}

export function buddyNameOf(state: { buddyName?: unknown }): string {
  return isValidBuddyName(state.buddyName) ? state.buddyName : DEFAULT_BUDDY_NAME;
}

export function userNameOf(state: { userName?: unknown }): string {
  return isValidBuddyName(state.userName) ? state.userName : DEFAULT_USER_NAME;
}
