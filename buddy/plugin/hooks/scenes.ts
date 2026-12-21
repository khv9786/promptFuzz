import type { Anim, Stage } from '../types'

// sfx: 효과음 (말풍선 없이 표시)
export type Frame = { say: string; dad: string; chin: string; kid: string; sfx?: boolean }
export type Snapshot = { stage: Stage; shavedAt: string; name: string; me: string; tokens: number }

export const STAGES: readonly Stage[] = ['smooth', 'stubble', 'bushy', 'rugged', 'hermit']

const LOOK: Record<Stage, { dad: string; chin: string; kid: string; say: string }> = {
  smooth: { dad: '( ^_^ )', chin: ' \\___/', kid: '(◕ᴗ◕  )', say: '이제 안 따가워요!' },
  stubble: { dad: '( o_o )', chin: ' \\,,,/', kid: '(◕．◕ )', say: '좀 까끌까끌해..' },
  bushy: { dad: '( =_= )', chin: ' \\vvv/', kid: '(  ◕_◕)›', say: '앗, 따가워' },
  rugged: { dad: '( -_- )', chin: ' \\www/', kid: '(  ╥_╥)›', say: '면도하고 와요..' },
  hermit: { dad: '( x_x )', chin: ' \\WWW/', kid: '( ;﹏;)›', say: '푹 쉬다 와요' },
}

// 수염이 길수록 면도질 횟수 증가
const STROKES: Record<Stage, string[]> = {
  smooth: [],
  stubble: [' (   )'],
  bushy: [' ( ##)', ' (  #)'],
  rugged: [' ( ##)', ' (  #)'],
  hermit: [' ( ##)', ' (  #)', ' (   )'],
}
const SOUNDS = ['슥-', '삭-', '스윽-']

export const CHAT: readonly string[] = [
  '오늘도 잘 부탁해요 아빠!',
  '옆에 있을게요',
  '물 한 잔 어때요?',
  '기지개 한 번 켜요',
  '창밖 한 번 보고 와요',
  '어깨 안 뻐근해요?',
  '코드는 내일도 있어요',
  '오늘 많이 애썼어요',
  '밥은 먹었어요?',
  '눈 한 번 꾹 감아 봐요',
  '허리 펴요, 아빠',
  '거북이 목 됐어요',
  '손목 한 번 돌려 볼래요?',
  '그 버그, 산책하면 풀릴지도요',
  '아빠 코드 멋있어요',
  '커밋은 했어요?',
  '저장은 했죠?',
  '숨 크게 한 번 쉬어요',
  '간식 먹을 시간 아니에요?',
  '아빠가 짠 거 저 좋아해요',
  '에러는 아빠 잘못 아니에요',
  '천천히 해도 돼요',
  '오늘 하늘 봤어요?',
  '의자랑 너무 친한 거 아니에요?',
  '테스트 초록불이면 기분 좋아요',
  '저도 옆에서 코딩하는 척 중이에요',
  '이름 짓는 게 제일 어렵죠',
  '금요일이라고 생각해 봐요',
  '퇴근하면 뭐 할 거예요?',
  '불러 줘서 좋아요',
]

/** 아직 안 한 멘트 중 하나. 다 했으면 null. */
export function chatLine(said: readonly string[], random: number): string | null {
  const left = CHAT.filter((line) => !said.includes(line))
  return left[Math.floor(random * left.length)] ?? null
}

export const columnsOf = (s: string): number =>
  [...s].reduce((w, ch) => w + ((ch.codePointAt(0) ?? 0) < 0x80 ? 1 : 2), 0)

// src/state/buddyName.ts와 동일 기준
const nameOf = (v: unknown, fallback: string): string =>
  typeof v === 'string' && /^[\p{L}\p{N}_-]+$/u.test(v) && columnsOf(v) <= 10 ? v : fallback

export const FRAME_MS: Record<Anim['scene'], number> = { idle: 0, grow: 550, shave: 700, bored: 1600 }

export function framesOf({ scene, from, to }: Pick<Anim, 'scene' | 'from' | 'to'>): Frame[] {
  const a = LOOK[from]
  const b = LOOK[to]
  if (scene === 'grow') {
    const mixed = a.chin.slice(0, 3) + b.chin.charAt(3) + a.chin.slice(4)
    return [
      { ...a, say: '' },
      { ...a, chin: mixed, say: '...어?' },
      { ...b, dad: '( O_O )', kid: a.kid, say: '뾱!', sfx: true },
      { ...b },
    ]
  }
  if (scene === 'shave') {
    return [
      { ...a, say: '' },
      { ...a, chin: ' (###)', say: '거품!', sfx: true },
      ...STROKES[from].map((chin, i) => ({ ...a, chin, say: SOUNDS[i] ?? '', sfx: true })),
      { ...LOOK.smooth, chin: ' \\___/ *' },
    ]
  }
  if (scene === 'bored') {
    return [
      { ...b, kid: '(◕_◕  )', say: '...' },
      { ...b, kid: '(¬_¬  )', say: '에이~' },
      { ...b, kid: '(¬‿¬  )', say: '할 거 없으시구나' },
      { ...b, dad: '( o_o;)', kid: '(≧▽≦ )', say: 'ㅋㅋㅋㅋㅋ' },
      { ...b, kid: '(-ᴗ-  )', say: '저 잠깐 쉴게요 zZ' },
      { ...b, kid: '(-ᴗ-  )', say: '저 잠깐 쉴게요 zZZ' },
    ]
  }
  return [{ ...b, say: '' }]
}

// 한국어 단계명은 src/state/stages.ts와 동일 기준
const DAD_LOOK: Record<Stage, { name: string; icon: string }> = {
  smooth: { name: '매끈', icon: '🙂' },
  stubble: { name: '까끌까끌', icon: '🌱' },
  bushy: { name: '북슬북슬', icon: '🧔' },
  rugged: { name: '따갑따갑', icon: '🌵' },
  hermit: { name: '고슴도치', icon: '🦔' },
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`
  return String(n)
}

/** 아빠 클릭 말풍선(한 줄씩, 클릭마다 번갈아). 정보만, 면도 이후 누적 기준. */
export function dadLines({ stage, tokens }: Pick<Snapshot, 'stage' | 'tokens'>): [string, string] {
  const look = DAD_LOOK[stage]
  return [`${look.name} 하다. ${look.icon}`, `면도 후 ${formatTokens(tokens)} 사용.`]
}

/** post된 클릭 메시지에서 누른 쪽 추출. 못 읽으면 kid(기존 동작). */
export function whoClicked(e: unknown): 'dad' | 'kid' {
  const seen = new Set<unknown>()
  const walk = (v: unknown, depth: number): 'dad' | 'kid' | null => {
    if (!v || typeof v !== 'object' || depth > 3 || seen.has(v)) return null
    seen.add(v)
    const who = (v as { who?: unknown }).who
    if (who === 'dad' || who === 'kid') return who
    for (const child of Object.values(v)) {
      const found = walk(child, depth + 1)
      if (found) return found
    }
    return null
  }
  return walk(e, 0) ?? 'kid'
}

export function parseSnapshot(raw: string): Snapshot | null {
  try {
    const data = JSON.parse(raw) as {
      currentStage?: unknown
      shaveHistory?: unknown
      buddyName?: unknown
      userName?: unknown
      cumulativeTokens?: unknown
    }
    const stage = STAGES.find((s) => s === data.currentStage)
    if (!stage) return null
    const history = Array.isArray(data.shaveHistory) ? data.shaveHistory : []
    const last = history[history.length - 1] as { at?: unknown } | undefined
    const tokens = typeof data.cumulativeTokens === 'number' && data.cumulativeTokens >= 0 ? data.cumulativeTokens : 0
    return { stage, shavedAt: typeof last?.at === 'string' ? last.at : '', name: nameOf(data.buddyName, 'Claude'), me: nameOf(data.userName, '당신'), tokens }
  } catch {
    return null
  }
}

export function detect(prev: Snapshot, next: Snapshot): Anim | null {
  if (next.shavedAt !== prev.shavedAt && next.shavedAt !== '') {
    if (prev.stage === 'smooth') return null
    return { scene: 'shave', from: prev.stage, to: 'smooth', frame: 0 }
  }
  if (STAGES.indexOf(next.stage) > STAGES.indexOf(prev.stage)) {
    return { scene: 'grow', from: prev.stage, to: next.stage, frame: 0 }
  }
  return null
}
