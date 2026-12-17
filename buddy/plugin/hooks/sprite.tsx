import type { ClientModule } from 'claude-code'
import type { Frame } from './scenes'

const Sprite: ClientModule<Frame, true> = ({ say, dad, chin, kid }, surface) => {
  if (surface.state === undefined) {
    surface.setState(true)
    surface.onPointer((e) => {
      if (e.type === 'down' && e.button === 'left') surface.post({ click: true })
    })
  }
  const { Box, Text } = surface.elements
  return (
    <Box flexDirection="column">
      <Text color="yellow">{say ? `"${say}"` : ' '}</Text>
      <Text>{'  .---.'}</Text>
      <Box>
        <Box width={12}>
          <Text>{` ${dad}`}</Text>
        </Box>
        <Text color="cyan">{kid}</Text>
      </Box>
      <Text>{` ${chin}`}</Text>
      <Text dimColor>{'  당신      Claude'}</Text>
    </Box>
  )
}

export default Sprite
