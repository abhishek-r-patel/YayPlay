import { useState } from 'react'
import type { ReactNode } from 'react'
import { Box, Grid2x2 } from 'lucide-react'
import { saveBoardView, useBoardView } from '../../lib/boardView'
import { TabletopFrame } from './TabletopFrame'
import type { TabletopProps } from './TabletopFrame'

export function ViewToggle({ flat }: { flat: boolean }) {
  return (
    <button type="button" className="view-toggle" aria-label={flat ? 'Show the 3D board' : 'Show the simple 2D board'}
      onClick={() => saveBoardView(flat ? '3d' : '2d')}>
      {flat ? <Box aria-hidden="true" /> : <Grid2x2 aria-hidden="true" />}{flat ? '3D' : '2D'}
    </button>
  )
}

type Props = Omit<TabletopProps, 'onFallback'> & {
  /** The same board drawn flat, for screens without 3D or too slow for it. */
  flat: ReactNode
  toggle?: boolean
}

/** One board with a 3D and a flat form. The choice is shared by every game on this device. */
export function SceneBoard({ flat, toggle = true, ...scene }: Props) {
  const view = useBoardView()
  const [broken, setBroken] = useState(false)
  const showFlat = broken || view === '2d' || view === '2d-auto'
  return (
    <>
      {showFlat ? flat : <TabletopFrame className="stage-scene" {...scene} onFallback={() => setBroken(true)} />}
      {toggle && !broken ? <ViewToggle flat={showFlat} /> : null}
    </>
  )
}
