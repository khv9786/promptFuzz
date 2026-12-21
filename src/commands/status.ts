import { getCurrentState, incrementStatusView, refreshState, sessionTokensFor, tick } from '../state/index.js';
import { isInstalled } from '../hooks/manager.js';
import { loadState } from '../state/storage.js';
import type { PromptFuzzState } from '../types/index.js';
import { readHookInput } from '../parser/hookInput.js';
import { compactHintFor, resolveCompactThreshold } from '../state/compactHint.js';
import { getLocalDateString } from '../state/dailyLog.js';
import { getStage, STAGE_ORDER, randomMessage, stageFromTokens } from '../state/stages.js';
import { getProfile } from '../state/profiles.js';
import { stageColor, theme } from '../ui/theme.js';
import { computeWeeklySummary, trendArrow } from '../state/weeklySummary.js';
import { educationHint } from '../ui/educationHint.js';
import { formatStatusLine } from './statusLine.js';
import { timeOfDayGreeting } from '../ui/greeting.js';
import { renderDuo } from '../ui/duo.js';
import { buddyNameOf } from '../state/buddyName.js';
import { getGitBranchLabel } from '../state/git.js';

const NUMERAL = ['①', '②', '③', '④', '⑤'] as const;

function numeralFor(id: string): string {
  const i = STAGE_ORDER.indexOf(id as never);
  return NUMERAL[i] ?? '';
}

/** COLUMNS 환경변수를 양의 정수로 파싱. 없음/NaN/0 → undefined (풀버전 fallback). */
function parseColumns(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/**
 * statusline용 한 줄 출력. 평문(ANSI 없음).
 * 증분 스캔(변경 없으면 ~10ms)을 같이 해서 누적·오늘·세션이 같은 시점, 같은 기준으로 보이게 함.
 * 단계 변화 알림은 Stop hook(tick)이 notifiedStage 기준으로 따로 판단.
 */
async function renderLine(): Promise<void> {
  const hookInput = await readHookInput(process.stdin);
  let state: PromptFuzzState;
  try {
    state = await refreshState();
  } catch (err) {
    // 다른 작업이 lock 중이면 읽기만 — 2초 뒤 다시 갱신됨
    if ((err as Error).name !== 'StateLockBusyError') throw err;
    state = await loadState();
  }
  const stage = stageFromTokens(state.cumulativeTokens, getProfile(state.thresholdProfile));
  // Claude Code v2.1.153+가 COLUMNS로 상태바 폭을 알려준다. 그 폭에 맞춰 적응.
  const columns = parseColumns(process.env.COLUMNS);
  const gitBranch = getGitBranchLabel(process.cwd());
  const todayTokens = state.dailyLog[getLocalDateString(new Date())]?.tokensAdded ?? 0;
  const sessionTokens = sessionTokensFor(state, hookInput?.sessionId);
  // 컨텍스트 잔여율은 이 hook 호출 순간의 값이라 state에 저장하지 않고 그대로 사용.
  const contextRemainingPercent = hookInput?.contextRemainingPercent ?? null;
  const fh = hookInput?.fiveHour ?? null;
  const fiveHour = fh
    ? { usedPercent: fh.usedPercent, resetsInMs: fh.resetsAt === null ? null : fh.resetsAt * 1000 - Date.now() }
    : null;
  const compactHint = compactHintFor(hookInput, resolveCompactThreshold(state.compactHintTokens), Date.now());
  console.log(
    formatStatusLine(
      state.cumulativeTokens, stage, columns, gitBranch, todayTokens, sessionTokens, contextRemainingPercent, fiveHour,
      compactHint
    )
  );
}

export interface StatusOptions {
  json?: boolean;
  line?: boolean;
}

export async function statusCommand(opts: StatusOptions = {}): Promise<void> {
  // --line: Claude Code 상태바(statusLine)용 경량 한 줄 출력.
  if (opts.line) {
    try {
      await renderLine();
    } catch (err) {
      // 상태바는 스택 대신 한 줄 안내 — 클래스 import 없이 name으로 판별(테스트 모킹 호환)
      if ((err as Error).name !== 'StateCorruptError') throw err;
      console.log('PromptFuzz ⚠ 상태 파일 확인 필요 (promptfuzz status)');
    }
    return;
  }

  await tick();

  const { state, stage } = await getCurrentState();
  const installed = await isInstalled();
  const todayTokens = state.dailyLog[getLocalDateString(new Date())]?.tokensAdded ?? 0;
  const sessionTokens = sessionTokensFor(state);

  // --json: 부수효과 없음 (count 증가 X, 교육 멘트 X).
  if (opts.json) {
    const summary = computeWeeklySummary(state.dailyLog);
    console.log(
      JSON.stringify(
        {
          cumulativeTokens: state.cumulativeTokens,
          stage: stage.id,
          stageNameKr: stage.nameKr,
          profile: state.thresholdProfile,
          shaveCount: state.shaveHistory.length,
          hookInstalled: installed,
          todayTokens,
          sessionTokens,
          weekly: summary,
        },
        null,
        2,
      ),
    );
    return;
  }

  const colorFn = stageColor(stage.id);

  const lines: string[] = [];
  lines.push(theme.bold('  PromptFuzz ─ 오늘의 수염'));
  const greeting = timeOfDayGreeting(new Date().getHours());
  if (greeting) lines.push('  ' + theme.dim(greeting));
  lines.push('');
  // 당신(고정) ↔ Claude(단계별로 멀어짐 + 고개 돌림). renderDuo가 평문 4줄을 만들고
  // 여기서 단계 색을 입힌다.
  for (const row of renderDuo(stage, buddyNameOf(state))) {
    lines.push('  ' + colorFn(row));
  }
  lines.push('');
  lines.push('  ' + colorFn(`"${randomMessage(stage)}"`));
  lines.push('');
  lines.push(
    '  ' +
      theme.dim('누적: ') +
      theme.bold(state.cumulativeTokens.toLocaleString()) +
      theme.dim(' 토큰  ·  단계: ') +
      colorFn(`${numeralFor(stage.id)} ${stage.nameKr}`) +
      theme.dim('  ·  면도 이력: ') +
      theme.bold(state.shaveHistory.length.toString())
  );
  lines.push(
    '  ' + theme.dim('프로필: ') + theme.bold(state.thresholdProfile) +
      theme.dim('  ·  promptfuzz config 로 변경')
  );

  const sessionPart = sessionTokens !== null
    ? theme.dim('  ·  이번 세션: ') + theme.bold(sessionTokens.toLocaleString()) + theme.dim(' 토큰')
    : '';
  lines.push(
    '  ' + theme.dim('오늘: ') + theme.bold(todayTokens.toLocaleString()) +
      theme.dim(' 토큰') + sessionPart
  );

  const summary = computeWeeklySummary(state.dailyLog);
  if (summary) {
    const avg = getStage(summary.avgStage);
    const parts = [
      theme.dim('최근 7일: ') +
        theme.dim('하루 최고 평균 ') + theme.bold(`${numeralFor(summary.avgStage)} ${avg.nameKr}`) +
        theme.dim(' · 면도 ') + theme.bold(`${summary.shaveCount}회`),
    ];
    if (summary.trend) {
      parts.push(theme.dim(' · 추세 ') + theme.bold(trendArrow(summary.trend)));
    }
    lines.push('  ' + parts.join(''));
  }

  lines.push('');

  if (!installed) {
    lines.push('  ' + theme.warning('⚠ ') + theme.dim('Hook이 설치되지 않았어요. ') + theme.info('promptfuzz install'));
  } else if (stage.id === 'bushy' || stage.id === 'rugged' || stage.id === 'hermit') {
    lines.push('  ' + theme.dim("💡 " + theme.info('promptfuzz shave') + ' 로 면도 + 스트레칭'));
  }

  // 첫 5회 교육 멘트 (count 증가는 사람용 출력에서만).
  const viewCount = await incrementStatusView();
  const hint = educationHint(viewCount);
  if (hint) {
    lines.push('  ' + theme.dim(hint));
  }

  console.log(lines.join('\n'));
}
