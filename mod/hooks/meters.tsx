// The clickable chips. Draws what the hooks module hands it and reports the pointer.
import type { ClientModule } from 'claude-code'

type Chip = { id: string; glyph: string; label: string; color: string; hot: boolean }
type Props = { chips: Chip[]; isRow: boolean }

const GAP = 2

const Meters: ClientModule<Props, string | null> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { chips, isRow } = props

  const under = (x: number, y: number) => {
    if (!isRow) {
      return chips[y]?.id ?? null
    }
    let start = 0
    for (const chip of chips) {
      const end = start + 2 + chip.label.length
      if (x >= start && x < end) {
        return chip.id
      }
      start = end + GAP
    }
    return null
  }

  surface.onPointer(event => {
    const id = event.type === 'leave' ? null : under(event.x, event.y)
    if (id !== (surface.state ?? null)) {
      surface.setState(id)
      surface.post({ kind: 'hover', id })
    }
    if (event.type === 'down' && id !== null) {
      surface.post({ kind: 'press', id })
    }
  })

  return (
    <Box flexDirection={isRow ? 'row' : 'column'} gap={isRow ? GAP : 0}>
      {chips.map(chip => (
        <Box>
          <Text color={chip.color}>{chip.glyph} </Text>
          <Text
            color={chip.hot ? '#E5484D' : undefined}
            dimColor={!chip.hot && surface.state !== chip.id}
            underline={surface.state === chip.id}
          >
            {chip.label}
          </Text>
        </Box>
      ))}
    </Box>
  )
}

export default Meters
