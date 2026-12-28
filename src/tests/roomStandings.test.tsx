import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RoomStandings } from '../platform/components/lobby/RoomStandings'

describe('Room standings', () => {
  it('adds an accessible discriminator for duplicate names', () => {
    const markup = renderToStaticMarkup(<RoomStandings standings={[
      { id: 'one', name: 'Alex', color: '#b71c1c', avatarId: '01-cat', wins: 1 },
      { id: 'two', name: 'Alex', color: '#b71c1c', avatarId: '02-dog', wins: 1 },
    ]} />)
    expect(markup).toContain('aria-label="Alex, player 1"')
    expect(markup).toContain('aria-label="Alex, player 2"')
  })
})
