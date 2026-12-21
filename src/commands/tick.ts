import chalk from 'chalk';
import { tick } from '../state/index.js';
import { loadState } from '../state/storage.js';
import { stageColor } from '../ui/theme.js';
import { isQuietNow } from '../state/quietHours.js';
import { renderStageChange } from './tickRender.js';
import { randomMessage } from '../state/stages.js';
import { isShortcutInstalled } from '../hooks/manager.js';

/**
 * Hook이 호출하는 명령. 100ms 이내 종료 목표.
 * 단계가 올라간 경우에만 메시지 출력 (소음 최소화).
 * - 면도로 인한 매끈 복귀에는 알림 없음.
 * - quiet hours 범위면 알림 suppress (dailyLog 갱신은 tick()에서 이미 수행).
 * - PROMPTFUZZ_COMPACT=1 이면 1줄 축약.
 */
export async function tickCommand(): Promise<void> {
  try {
    const result = await tick();
    if (!result.stageChanged || result.stage.id === 'smooth') return;

    // quiet hours suppress (상태는 이미 갱신됨, 알림만 침묵).
    const state = await loadState();
    if (isQuietNow(state.quietHours, new Date().getHours())) return;

    // hook의 stdout은 파이프라 chalk가 색을 끄지만, Claude Code는 ANSI를 렌더링함
    if (!process.env.NO_COLOR && chalk.level === 0) chalk.level = 1;
    const colorFn = stageColor(result.stage.id);

    const compact = process.env.PROMPTFUZZ_COMPACT === '1';
    const lines = renderStageChange({
      stage: result.stage,
      previousStage: result.previousStage,
      compact,
      message: randomMessage(result.stage),
      shortcutOn: await isShortcutInstalled(),
    });

    // 구분선은 "Stop says:" 머리말과 겹치는 노이즈라 제외
    const systemMessage = lines
      .filter((line) => !/^━+$/.test(line))
      .join('\n')
      .trim()
      .split('\n')
      .map((line) => (compact || line.includes('수염이 자랐어요') ? colorFn(line) : line))
      .join('\n');

    // Stop hook의 일반 stdout은 화면에 안 보임 — systemMessage JSON만 "Stop says:"로 표시됨
    console.log(JSON.stringify({ systemMessage }));
  } catch {
    // tick은 절대 사용자 작업을 막지 않아야 함. 조용히 실패.
    process.exitCode = 0;
  }
}
