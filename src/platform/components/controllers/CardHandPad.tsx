import { useEffect, useRef, useState } from 'react'
import { BellRing, Layers2, X } from 'lucide-react'
import { COLORS } from '../../../games/yuno/types'
import type { Card, Color } from '../../../games/yuno/types'
import { CardFace } from '../../../games/yuno/CardFace'
import { useBoardView } from '../../lib/boardView'
import { cardName, colorNames, colorSymbols } from '../../../games/yuno/cardArt'
import { FitTiles } from '../../../games/layout'

type Props = {
  cards: Card[]
  playableCardIds: string[]
  isTurn: boolean
  waitingFor: string | null
  canCall: boolean
  canCatch: boolean
  connected: boolean
  pending: boolean
  onPlay: (cardId: string, color?: Color) => void
  onDraw: () => void
  onCall: () => void
  onCatch: () => void
}

export function CardHandPad(props: Props) {
  const [wild, setWild] = useState<Card | null>(null)
  const flat = (useBoardView() ?? '3d') !== '3d'
  const [sceneStatus, setSceneStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [renderedCards, setRenderedCards] = useState<Card[] | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const playable = new Set(props.playableCardIds)
  const canAct = props.connected && !props.pending && props.isTurn

  useEffect(() => {
    let active = true
    let dispose: (() => void) | undefined
    setSceneStatus('loading')
    if (flat) return
    void import('../three/PlayerHandScene').then(({ mountPlayerHandScene }) => {
      if (!active || !stage.current || !scroll.current) return
      dispose = mountPlayerHandScene(stage.current, scroll.current, props.cards, () => {
        if (active) {
          console.warn('Player 3D card view is unavailable.')
          setSceneStatus('failed')
          dispose?.()
          dispose = undefined
        }
      })
      if (active) {
        setRenderedCards(props.cards)
        setSceneStatus('ready')
      }
    }).catch((error: unknown) => {
      console.error('Player 3D cards are unavailable.', error)
      if (active) setSceneStatus('failed')
    })
    return () => { active = false; dispose?.() }
  }, [props.cards, flat])

  useEffect(() => {
    if (wild && canAct) dialog.current?.showModal()
    else if (dialog.current?.open) dialog.current.close()
  }, [wild, canAct])

  useEffect(() => {
    if (!canAct) setWild(null)
  }, [canAct])

  const play = (card: Card) => {
    if (!canAct || !playable.has(card.id)) return
    if (card.color === null) setWild(card)
    else props.onPlay(card.id)
  }

  const moveCardFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const buttons = [...(scroll.current?.querySelectorAll<HTMLButtonElement>('.hand-card:not(:disabled)') ?? [])]
    if (buttons.length === 0) return
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const step = event.key === 'ArrowRight' ? 1 : -1
    const next = index < 0 ? 0 : (index + step + buttons.length) % buttons.length
    buttons[next]?.focus()
    event.preventDefault()
  }

  useEffect(() => {
    if (!wild || !canAct) return
    const onWildKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const idx = ['1', '2', '3', '4'].indexOf(event.key)
      const picked = idx >= 0 ? COLORS[idx] : undefined
      if (!picked) return
      event.preventDefault()
      props.onPlay(wild.id, picked)
      setWild(null)
    }
    window.addEventListener('keydown', onWildKey)
    return () => window.removeEventListener('keydown', onWildKey)
  }, [wild, canAct, props.onPlay])

  return <section className="hand-pad" aria-label="Your cards">
    <p className="turn-banner" role="status">
      {!props.connected ? 'Reconnecting…' : props.pending ? 'Waiting for confirmation…' :
        props.isTurn ? 'Your turn' : `Waiting for ${props.waitingFor ?? 'the host'}`}
    </p>
    {sceneStatus === 'failed' && <p className="notice" role="status">3D cards are unavailable. Showing accessible 2D cards instead.</p>}
    <div className={`hand-stage${sceneStatus === 'ready' && renderedCards === props.cards ? ' hand-3d-ready' : ''}`}>
      <div className="hand-scene" ref={stage} aria-hidden="true" />
      <div className="hand-scroll" ref={scroll} aria-label="Card hand" onKeyDown={moveCardFocus}>
        <FitTiles ratio={0.7} max={150} gap={6}>{props.cards.map((card) => <button
          key={card.id}
          type="button"
          className={`hand-card${playable.has(card.id) ? ' is-playable' : ''}`}
          aria-label={cardName(card)}
          disabled={!canAct || !playable.has(card.id)}
          onClick={() => play(card)}
        >
          <CardFace card={card} />
        </button>)}</FitTiles>
      </div>
    </div>
    <div className="hand-actions">
      <button type="button" className="button button-secondary" disabled={!canAct} onClick={props.onDraw}><Layers2 aria-hidden="true" />Draw card</button>
      {props.canCall && <button type="button" className="button button-primary" disabled={!props.connected || props.pending} onClick={props.onCall}>
        <BellRing aria-hidden="true" />Call last card!
      </button>}
      {props.canCatch && <button type="button" className="button button-primary" disabled={!props.connected || props.pending} onClick={props.onCatch}>
        <BellRing aria-hidden="true" />Catch missed call
      </button>}
    </div>
    <dialog ref={dialog} className="color-dialog" aria-labelledby="card-color-dialog-title"
      onCancel={() => setWild(null)} onClose={() => setWild(null)}>
      <h2 id="card-color-dialog-title">Choose the next color</h2>
      <div className="color-options">
        {COLORS.map((color, index) => <button type="button" key={color} className={`color-choice card-${color}`} onClick={() => {
          if (wild && canAct) props.onPlay(wild.id, color)
          setWild(null)
        }}>{colorSymbols[color]} {colorNames[color]} <span className="shortcut-hint" aria-hidden="true">({index + 1})</span></button>)}
      </div>
      <button type="button" className="button button-secondary" onClick={() => setWild(null)}><X aria-hidden="true" />Cancel</button>
    </dialog>
  </section>
}
