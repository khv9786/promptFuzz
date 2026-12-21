import { loadState, saveState, withStateLock } from '../state/storage.js';
import { stageFromTokens } from '../state/stages.js';
import { PROFILES, getProfile, isValidProfileId } from '../state/profiles.js';
import { parseQuietHours, formatQuietHours } from '../state/quietHours.js';
import {
  parseCompactHint,
  resolveCompactThreshold,
  DEFAULT_COMPACT_HINT_TOKENS,
  MIN_COMPACT_HINT_TOKENS,
  MAX_COMPACT_HINT_TOKENS,
} from '../state/compactHint.js';
import { theme } from '../ui/theme.js';
import type { ProfileId } from '../types/index.js';

const NUMERAL = ['①', '②', '③', '④', '⑤'] as const;

export interface ConfigOptions {
  threshold?: string | boolean;
  quietHours?: string;
  compactHint?: string;
  json?: boolean;
}

export async function configCommand(opts: ConfigOptions = {}): Promise<void> {
  // --json → 현재 프로필 + 임계치를 JSON으로 (부수효과 없음)
  if (opts.json) {
    const state = await loadState();
    const profile = getProfile(state.thresholdProfile);
    console.log(
      JSON.stringify(
        {
          profile: profile.id,
          nameKr: profile.nameKr,
          description: profile.description,
          thresholds: profile.thresholds,
          quietHours: state.quietHours,
          compactHintTokens: resolveCompactThreshold(state.compactHintTokens),
        },
        null,
        2,
      ),
    );
    return;
  }

  // --quiet-hours <range|off>
  if (typeof opts.quietHours === 'string') {
    await changeQuietHours(opts.quietHours);
    return;
  }

  // --compact-hint <tokens|off|default>
  if (typeof opts.compactHint === 'string') {
    await changeCompactHint(opts.compactHint);
    return;
  }

  // --threshold 값 없이 호출 → 사용 가능한 프로필 안내
  if (opts.threshold === true) {
    printProfileChoices();
    return;
  }

  // --threshold <profile> → 변경
  if (typeof opts.threshold === 'string') {
    await changeProfile(opts.threshold);
    return;
  }

  // 인자 없음 → 현재 설정 표시
  await printCurrent();
}

async function changeQuietHours(raw: string): Promise<void> {
  const parsed = parseQuietHours(raw);
  if (parsed === undefined) {
    console.error(theme.danger(`잘못된 형식: '${raw}'`));
    console.error(theme.dim('예: 23-07 (밤 11시~아침 7시), 해제: off'));
    process.exitCode = 1;
    return;
  }
  await withStateLock(async () => {
    const state = await loadState();
    await saveState({ ...state, quietHours: parsed });
  });
  if (parsed === null) {
    console.log(theme.success('✓ 침묵 시간대를 해제했습니다.'));
  } else {
    console.log(theme.success(`✓ 침묵 시간대를 ${formatQuietHours(parsed)}로 설정했습니다.`));
    console.log(theme.dim('  이 시간엔 단계 변화 알림이 조용합니다 (기록은 계속).'));
  }
}

async function changeCompactHint(raw: string): Promise<void> {
  const parsed = parseCompactHint(raw);
  if (parsed === undefined) {
    console.error(theme.danger(`잘못된 값: '${raw}'`));
    console.error(
      theme.dim(`예: 150k, 120000 (${MIN_COMPACT_HINT_TOKENS.toLocaleString()}~${MAX_COMPACT_HINT_TOKENS.toLocaleString()}), 끄기: off, 기본값: default`),
    );
    process.exitCode = 1;
    return;
  }
  await withStateLock(async () => {
    const state = await loadState();
    const { compactHintTokens: _prev, ...rest } = state;
    await saveState(parsed === null ? rest : { ...rest, compactHintTokens: parsed });
  });
  if (parsed === 0) {
    console.log(theme.success('✓ compact 안내를 껐습니다.'));
  } else {
    const tokens = parsed ?? DEFAULT_COMPACT_HINT_TOKENS;
    console.log(theme.success(`✓ 컨텍스트가 ${tokens.toLocaleString()} 토큰을 넘으면 compact를 살짝 안내할게요.`));
  }
}

function formatCompactHint(stored: number | undefined): string {
  const v = resolveCompactThreshold(stored);
  if (v === 0) return '끔';
  return `${v.toLocaleString()} 토큰` + (stored === undefined ? ' (기본값)' : '');
}

async function printCurrent(): Promise<void> {
  const state = await loadState();
  const profile = getProfile(state.thresholdProfile);
  const t = profile.thresholds;

  const lines: string[] = [];
  lines.push(theme.bold('🎚 PromptFuzz 설정'));
  lines.push('');
  lines.push(theme.dim('현재 프로필: ') + theme.info(theme.bold(profile.id)) + theme.dim(` (${profile.nameKr})`));
  lines.push(theme.dim('설명: ') + profile.description);
  lines.push('');
  lines.push(theme.dim('임계치:'));
  lines.push(`  ${NUMERAL[0]} 매끈      ` + fmtRange(0, t.stubble));
  lines.push(`  ${NUMERAL[1]} 까끌까끌  ` + fmtRange(t.stubble, t.bushy));
  lines.push(`  ${NUMERAL[2]} 북슬북슬  ` + fmtRange(t.bushy, t.rugged));
  lines.push(`  ${NUMERAL[3]} 따갑따갑  ` + fmtRange(t.rugged, t.hermit));
  lines.push(`  ${NUMERAL[4]} 고슴도치  ` + theme.bold(t.hermit.toLocaleString()) + '+');
  lines.push('');
  lines.push(theme.dim('침묵 시간대: ') + theme.bold(formatQuietHours(state.quietHours)));
  lines.push(theme.dim('compact 안내: ') + theme.bold(formatCompactHint(state.compactHintTokens)));
  lines.push('');
  lines.push(theme.dim('다른 프로필: ') + theme.info('promptfuzz config --threshold {light|medium|heavy|extreme}'));

  console.log(lines.join('\n'));
}

async function changeProfile(raw: string): Promise<void> {
  const id = raw.trim().toLowerCase();
  if (!isValidProfileId(id)) {
    console.error(theme.danger(`알 수 없는 프로필: '${raw}'`));
    console.error(theme.dim('사용 가능: light | medium | heavy | extreme'));
    process.exitCode = 1;
    return;
  }

  const profile = getProfile(id as ProfileId);
  const { state, stage } = await withStateLock(async () => {
    const latest = await loadState();
    const next = stageFromTokens(latest.cumulativeTokens, profile);
    // 프로필 변경으로 달라진 단계는 알림 대상이 아님 — notifiedStage도 함께 맞춤
    await saveState({ ...latest, thresholdProfile: id as ProfileId, currentStage: next.id, notifiedStage: next.id });
    return { state: latest, stage: next };
  });

  console.log(theme.success(`✓ 프로필을 '${id}'로 변경했습니다.`));
  console.log(
    theme.dim(`현재 누적 토큰(${state.cumulativeTokens.toLocaleString()})으로 단계를 재계산합니다... `) +
      theme.bold(stage.nameKr)
  );
}

function printProfileChoices(): void {
  const lines: string[] = [];
  lines.push(theme.bold('🎚 사용 가능한 프로필'));
  lines.push('');
  for (const p of Object.values(PROFILES)) {
    lines.push(theme.info(theme.bold(p.id)) + theme.dim(` — ${p.nameKr}`));
    lines.push('  ' + theme.dim(p.description));
  }
  lines.push('');
  lines.push(theme.dim('변경: ') + theme.info('promptfuzz config --threshold <id>'));
  console.log(lines.join('\n'));
}

function fmtRange(from: number, to: number): string {
  return theme.bold(from.toLocaleString()) + theme.dim(' ~ ') + theme.bold(to.toLocaleString());
}
