import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'
import type { Anim, Stage } from '../types'
import {
  FRAME_MS, STAGES, chatLine, columnsOf, dadLines, detect, framesOf, parseSnapshot, whoClicked, type Snapshot,
} from './scenes'

// 클릭 말풍선. 문구와 말하는 쪽(꼬리·색)을 한 값으로 묶어 한 번에 갱신 — 따로 쓰면 이전 문구가 새 색으로 한 프레임 비침
const say = atom({ plugin: 'promptfuzz-buddy', key: 'say' } as const, { text: '', from: 'kid' } as { text: string; from: 'dad' | 'kid' })
let dadClicks = 0
// 네온 주황. 아이 말풍선(cyan)과 구분
const DAD_COLOR = '#ff5f1f'
const BUBBLE_MS = 4000
let bubbleTimer: Timer | undefined
let said: string[] = []

const idle = (stage: Stage): Anim => ({ scene: 'idle', from: stage, to: stage, frame: 0 })

const anim = atom({ plugin: 'promptfuzz-buddy', key: 'anim' } as const, idle('smooth'), { shape: 'v2' })

const kidName = atom({ plugin: 'promptfuzz-buddy', key: 'name' } as const, 'Claude')
const dadName = atom({ plugin: 'promptfuzz-buddy', key: 'me' } as const, '당신')

// 옆자리에 그리는 mod 이름 목록
const cells = atom({ plugin: 'promptfuzz-buddy', key: 'cells' } as const, [] as string[])

const isRival = (name: string): boolean => /buddy/i.test(name) && name !== 'promptfuzz-buddy'

const WIDTH = 24
const POLL_MS = 2000
const HOLD_MS = 4000

let timer: Timer | undefined
let hold: Timer | undefined
let last: Snapshot | null = null
let playing = false
let seen = ''

async function play($: EngineInterface, scene: Anim): Promise<void> {
  timer?.cancel()
  hold?.cancel()
  playing = true
  await update($, anim, () => scene)
  const end = framesOf(scene).length - 1
  let frame = 0
  timer = $.clock.every(FRAME_MS[scene.scene], () => {
    frame = Math.min(frame + 1, end)
    void update($, anim, () => ({ ...scene, frame }))
    if (frame < end) return
    timer?.cancel()
    hold = $.clock.after(HOLD_MS, () => {
      playing = false
      void update($, anim, () => idle(last?.stage ?? scene.to))
    })
  })
}

async function snapshot($: EngineInterface): Promise<Snapshot | null> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (!home) return null
  try {
    return parseSnapshot(await $.fs.read(`${home}/.promptfuzz/state.json`))
  } catch {
    return null
  }
}

async function poll($: EngineInterface): Promise<void> {
  const now = await snapshot($)
  if (!now) return
  const prev = last
  last = now
  if ((await read($, kidName)) !== now.name) await update($, kidName, () => now.name)
  if ((await read($, dadName)) !== now.me) await update($, dadName, () => now.me)
  const event = prev ? detect(prev, now) : null
  if (event) return play($, event)
  if (playing) return
  const shown = await read($, anim)
  if (shown.scene !== 'idle' || shown.to !== now.stage) await update($, anim, () => idle(now.stage))
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'fuzz-demo',
      description: 'PromptFuzz 애니메이션 미리 보기',
      argumentHint: 'grow | shave [1-5]',
      immediate: true,
    })
    await poll($)
    $.clock.every(POLL_MS, () => void poll($))
    return next(e)
  })

  on('command.run', { command: 'fuzz-demo' }, async ($, e) => {
    const [scene, n] = e.args.trim().split(/\s+/)
    if (scene === 'who') {
      const names = await read($, cells)
      return { text: `옆자리: ${names.length ? names.join(', ') : '없음'}`, isTextDisplayOnly: true }
    }
    const picked = n ? STAGES[Number(n) - 1] : undefined
    const current = last?.stage ?? 'smooth'
    if (scene === 'grow') {
      const to = picked && picked !== 'smooth' ? picked : (STAGES[STAGES.indexOf(current) + 1] ?? 'hermit')
      await play($, { scene, from: STAGES[STAGES.indexOf(to) - 1]!, to, frame: 0 })
      return { text: '수염이 자라는 중...', isTextDisplayOnly: true }
    }
    if (scene === 'shave') {
      const from = picked ?? (current === 'smooth' ? 'rugged' : current)
      await play($, { scene, from: from === 'smooth' ? 'stubble' : from, to: 'smooth', frame: 0 })
      return { text: '면도하는 중...', isTextDisplayOnly: true }
    }
    return { text: '/fuzz-demo grow [2-5] 또는 /fuzz-demo shave [2-5]', isTextDisplayOnly: true }
  })

  on('ui.message', async ($, e) => {
    // 삐친 동안은 클릭 무시
    if ((await read($, anim)).scene === 'bored') return {}
    bubbleTimer?.cancel()
    if (whoClicked(e) === 'dad') {
      // 정보만: 클릭마다 단계 줄 ↔ 토큰 줄 번갈아
      const lines = dadLines(last ?? { stage: 'smooth', tokens: 0 })
      const info = lines[dadClicks % 2]!
      dadClicks += 1
      await update($, say, () => ({ text: info, from: 'dad' }))
      bubbleTimer = $.clock.after(BUBBLE_MS, () => void update($, say, (s) => ({ ...s, text: '' })))
      return {}
    }
    const line = chatLine(said, Math.random())
    if (line === null) {
      said = []
      await update($, say, () => ({ text: '', from: 'kid' }))
      const stage = last?.stage ?? 'smooth'
      await play($, { scene: 'bored', from: stage, to: stage, frame: 0 })
      return {}
    }
    said = [...said, line]
    await update($, say, () => ({ text: line, from: 'kid' }))
    bubbleTimer = $.clock.after(BUBBLE_MS, () => void update($, say, (s) => ({ ...s, text: '' })))
    return {}
  })

  on('ui.render', { component: 'BesidePromptList' },($, e, next) => {
    const names = [...e.props.plugins]
    const key = names.join('\n')
    if (key !== seen) {
      seen = key
      // 그리는 도중의 state 쓰기 회피
      $.clock.after(0, () => void update($, cells, () => names))
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const rival = (await read($, cells)).find(isRival)
    if (!rival) return next(e)
    const { Text } = $.ui.resolve(e)
    // 이름으로 추정한 감지라 상대를 그대로 밝힘
    return <Text dimColor>{`🧔 지금 이 자리는 ${rival} 가 쓰고 있어요. 끄면 PromptFuzz 가족이 나와요`}</Text>
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.props.maxColumns < WIDTH) return next(e)
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)
    const { Box, Text, Client } = $.ui.resolve(e)
    // 폭 0 셀 유지 — 셀이 없으면 목록 hook이 안 불려 buddy 꺼짐을 감지 못함
    if ((await read($, cells)).some(isRival)) return <Box width={0} />

    const state = await read($, anim)
    const frames = framesOf(state)
    const frame = frames[state.frame] ?? frames[0]!
    // 클릭 멘트가 장면 대사보다 우선
    const clicked = await read($, say)
    const line = clicked.text || (frame.sfx ? '' : frame.say)
    const bubbleWidth = Math.min(WIDTH, Math.max(12, columnsOf(line) + 4))
    const name = await read($, kidName)
    const me = await read($, dadName)
    // 장면 대사(클릭 아님)는 항상 아이 말투·색
    const fromDad = clicked.text !== '' && clicked.from === 'dad'
    // 말풍선 꼬리 행: 아빠는 왼쪽(╱), 아이는 오른쪽(╲), 말풍선 없으면 효과음 자리
    const top = !line ? (frame.sfx && frame.say ? `"${frame.say}"` : ' ') : fromDad ? '   ╱' : '               ╲'
    const bubbleColor = fromDad ? DAD_COLOR : 'cyan'
    return (
      <Box width={WIDTH} height={1}>
        <Box position="absolute" bottom={0} left={0} flexDirection="column">
          {line ? (
            <Box width={WIDTH} justifyContent={fromDad ? 'flex-start' : 'flex-end'}>
              <Box width={bubbleWidth} borderStyle="round" borderColor={bubbleColor} paddingX={1}>
                <Text italic color={fromDad ? DAD_COLOR : undefined}>{line}</Text>
              </Box>
            </Box>
          ) : null}
          <Text color={line ? bubbleColor : 'yellow'}>{top}</Text>
          <Box>
            <Client key="dad" module="./sprite.tsx" props={{ who: 'dad', dad: frame.dad, chin: frame.chin, kid: frame.kid, name, me }} width={12} height={4} />
            <Client key="kid" module="./sprite.tsx" props={{ who: 'kid', dad: frame.dad, chin: frame.chin, kid: frame.kid, name, me }} width={12} height={4} />
          </Box>
        </Box>
      </Box>
    )
  })
}
