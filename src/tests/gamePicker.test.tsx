import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GamePicker } from '../platform/components/lobby/GamePicker'

describe('Game picker', () => {
  it('locks filters and selection while start is pending', () => {
    const markup = renderToStaticMarkup(<GamePicker disabled onSelect={() => {}} selectedId="yuno" />)
    expect(markup.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(8)
  })
})
