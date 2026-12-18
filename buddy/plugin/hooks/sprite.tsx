import type { ClientModule } from 'claude-code'
import type { Frame } from './scenes'

export type SpriteProps = Frame & { name: string; speaking: boolean }

const Sprite: ClientModule<SpriteProps, true> = ({ say, sfx, dad, chin, kid, name, speaking }, surface) => {
  if (surface.state === undefined) {
    surface.setState(true)
    surface.onPointer((e) => {
      if (e.type === 'down' && e.button === 'left') surface.post({ click: true })
    })
  }
  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column">
      {/* 말풍선이 있으면 Claude 쪽 꼬리, 없으면 효과음 자리 */}
      <Text color={speaking ? 'cyan' : 'yellow'}>{speaking ? '               ╲' : sfx && say ? `"${say}"` : ' '}</Text>
      <Text>{'  .---.'}</Text>
      <Box>
        <Box width={12}>
          <Text>{` ${dad}`}</Text>
        </Box>
        <Text color="cyan">{kid}</Text>
      </Box>
      <Text>{` ${chin}`}</Text>
      <Text dimColor>{`  당신      ${name}`}</Text>
    </Box>
  )
}

export default Sprite
