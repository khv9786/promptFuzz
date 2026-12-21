import chalk from 'chalk';
import { tick, performShave, recordStretchCard } from '../state/index.js';
import { getStage, randomMessage } from '../state/stages.js';
import { randomStretchCard } from '../data/stretches.js';
import { renderDuo } from '../ui/duo.js';
import { buddyNameOf, userNameOf } from '../state/buddyName.js';
import { renameTarget, nameSummary, type NameTarget } from './name.js';
import { stageColor, theme } from '../ui/theme.js';
import { scanActivity, scanBreakdown } from '../parser/index.js';
import { summarizeBreakdown } from '../state/breakdown.js';
import { renderBreakdown } from './breakdown.js';
import { summarizeWeek, startOfWeek, IDLE_GAP_MS } from '../state/activeTime.js';
import { renderTime } from './time.js';
import { gameLaunchSpec, openWindow, type LaunchSpec } from './gameWindow.js';

export type Shortcut = 'shave' | 'status' | 'game' | 'time' | 'breakdown';

const SHORTCUTS: Record<string, Shortcut> = {
  면도: 'shave',
  수염: 'status',
  시간: 'time',
  내역: 'breakdown',
  면도게임: 'game',
  '면도 게임': 'game',
};

/** 완전 일치만 인정 — "면도 기능 고쳐줘" 같은 작업 지시를 삼키면 안 됨. */
export function matchShortcut(text: string): Shortcut | null {
  const key = text.trim().normalize('NFC');
  return Object.prototype.hasOwnProperty.call(SHORTCUTS, key) ? SHORTCUTS[key]! : null;
}

export type RenameMatch = { target: NameTarget; name: string } | 'help';

const RENAME_TARGETS: Record<string, NameTarget> = { 당신: 'user', 아이: 'buddy', claude: 'buddy' };

/**
 * "이름변경 당신 철수" / "이름변경 Claude 콩이" / "이름변경"(안내)만. 예전 "아이이름 콩이"도 인정.
 * 뒤가 정해진 형식이 아니면 작업 지시로 보고 통과.
 */
export function matchRename(text: string): RenameMatch | null {
  const t = text.trim().normalize('NFC');
  if (t === '이름변경') return 'help';
  const legacy = /^아이이름 (\S+)$/.exec(t);
  if (legacy) return { target: 'buddy', name: legacy[1]! };
  const m = /^이름변경 (\S+) (\S+)$/.exec(t);
  const target = m ? RENAME_TARGETS[m[1]!.toLowerCase()] : undefined;
  return m && target ? { target, name: m[2]! } : null;
}

async function readPrompt(input: AsyncIterable<string | Buffer>): Promise<string | null> {
  const chunks: Buffer[] = [];
  for await (const chunk of input) chunks.push(Buffer.from(chunk));
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
  if (!parsed || typeof parsed !== 'object') return null;
  const prompt = (parsed as Record<string, unknown>).prompt;
  return typeof prompt === 'string' ? prompt : null;
}

async function shaveReason(): Promise<string> {
  // 먼저 스캔해야 "이미 매끈한지"와 면도 직전 단계를 정확히 앎
  const { state, stage } = await tick();

  const lines: string[] = [];
  if (state.cumulativeTokens === 0) {
    lines.push(theme.success('✓ 이미 매끈해요. 스트레칭만 한 번 어때요?'));
  } else {
    await performShave();
    const smooth = getStage('smooth');
    lines.push(
      theme.success('🪒 매끈해졌어요!') +
        `  ${stage.devFace} ${stage.beardArt}  →  ${smooth.devFace} ${smooth.beardArt}`,
    );
  }

  const card = randomStretchCard(state.stretchCardsShown);
  lines.push('', theme.bold(`🧘 ${card.title}`));
  card.steps.forEach((step, i) => lines.push(`  ${i + 1}. ${step}`));

  // 면도는 이미 끝났으므로 카드 기록 실패로 통과시키지 않음
  await recordStretchCard(card.id).catch(() => {});
  return lines.join('\n');
}

// 창을 못 열면 입력을 흘려보내지 않고 그 자리에서 면도
async function shaveOrGameReason(opts: PromptCommandOptions): Promise<string> {
  if (gameLaunchSpec(opts.platform ?? process.platform, process.argv[1])) {
    try {
      return await gameReason(opts);
    } catch {
      // 아래 즉시 면도로 진행
    }
  }
  return shaveReason();
}

async function statusReason(): Promise<string> {
  const { state, stage } = await tick();
  const colorFn = stageColor(stage.id);
  return [
    ...renderDuo(stage, buddyNameOf(state), userNameOf(state)).map((row) => colorFn(row)),
    '',
    colorFn(`"${randomMessage(stage)}"`),
    '',
    theme.dim('누적 ') + theme.bold(state.cumulativeTokens.toLocaleString()) +
      theme.dim(' 토큰  ·  ') + colorFn(stage.nameKr),
    theme.dim('상태바: 📅 오늘 · 💬 이 대화 · 🔋 남은 컨텍스트 · ⏳ 5시간 사용률 · 🧴 compact 안내'),
  ].join('\n');
}

async function timeReason(): Promise<string> {
  const now = new Date();
  return renderTime(summarizeWeek(await scanActivity(startOfWeek(now).getTime() - IDLE_GAP_MS), now));
}

async function breakdownReason(): Promise<string> {
  return renderBreakdown(summarizeBreakdown(await scanBreakdown(startOfWeek(new Date()).getTime())));
}

async function gameReason(opts: PromptCommandOptions): Promise<string> {
  const spec = gameLaunchSpec(opts.platform ?? process.platform, process.argv[1]);
  if (!spec) {
    return '🪒 미니게임 창 열기는 아직 Windows에서만 돼요.\n' +
      `  터미널에서 ${theme.info('promptfuzz shave')} 를 실행하거나, 여기서 ${theme.info('면도')} 라고 쳐 주세요.`;
  }
  await (opts.open ?? openWindow)(spec);
  return theme.success('🎮 면도 게임 창을 열었어요.') + '\n' + theme.dim('  다녀오세요. 여기는 그대로 둘게요.');
}

export interface PromptCommandOptions {
  /** 테스트 주입용. 미지정 시 process.stdin. */
  input?: AsyncIterable<string | Buffer>;
  /** 테스트 주입용. 미지정 시 process.platform. */
  platform?: NodeJS.Platform;
  /** 테스트 주입용. 미지정 시 실제 창을 연다. */
  open?: (spec: LaunchSpec) => Promise<void>;
}

/**
 * UserPromptSubmit hook이 호출하는 명령.
 * 단축어와 완전 일치할 때만 입력을 막고 결과를 reason으로 보여준다.
 * 그 외(불일치·파싱 실패·내부 오류)는 출력 없이 종료해 입력을 그대로 통과시킨다.
 */
export async function promptCommand(opts: PromptCommandOptions = {}): Promise<void> {
  if (!opts.input && process.stdin.isTTY) return;

  try {
    const prompt = await readPrompt(opts.input ?? process.stdin);
    const shortcut = prompt === null ? null : matchShortcut(prompt);
    const rename = prompt === null ? null : matchRename(prompt);
    if (!shortcut && rename === null) return;

    // hook의 stdout은 파이프라 chalk가 색을 끄지만, Claude Code는 ANSI를 렌더링함
    if (!process.env.NO_COLOR && chalk.level === 0) chalk.level = 1;

    const reason =
      rename === 'help' ? await nameSummary()
      : rename !== null ? (await renameTarget(rename.target, rename.name)).message
      : shortcut === 'shave' ? await shaveOrGameReason(opts)
      : shortcut === 'game' ? await gameReason(opts)
      : shortcut === 'time' ? await timeReason()
      : shortcut === 'breakdown' ? await breakdownReason()
      : await statusReason();
    console.log(JSON.stringify({ decision: 'block', reason }));
  } catch {
    // PromptFuzz 문제로 Claude Code 입력이 막히면 안 됨
  }
}
