import type { ClientModule } from 'claude-code'
import type { Frame } from './scenes'

export type SpriteProps = Pick<Frame, 'dad' | 'chin' | 'kid'> & { who: 'dad' | 'kid'; name: string; me: string }

// 아빠·아이를 별도 Client로 그려 클릭 대상을 구분 (who를 post)
const Sprite: ClientModule<SpriteProps, true> = ({ who, dad, chin, kid, name, me }, surface) => {
  if (surface.state === undefined) {
    surface.setState(true)
    surface.onPointer((e) => {
      if (e.type === 'down' && e.button === 'left') surface.post({ click: true, who })
    })
  }
  const { Box, Text } = surface.elements
  if (who === 'dad') {
    return (
      <Box flexDirection="column">
        <Text>{'  .---.'}</Text>
        <Text>{` ${dad}`}</Text>
        <Text>{` ${chin}`}</Text>
        <Text dimColor>{`  ${me}`}</Text>
      </Box>
    )
  }
  return (
    <Box flexDirection="column">
      <Text>{' '}</Text>
      <Text color="cyan">{kid}</Text>
      <Text>{' '}</Text>
      <Text dimColor>{name}</Text>
    </Box>
  )
}

export default Sprite
