import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { useSecondsLeft } from '../useSecondsLeft'
import { MAX_MISTAKES, formatTimer, type BombModule, type DefuseStage } from './logic'
import { MANUAL_PAGES, SYMBOL_NAMES, type ModuleKind } from './puzzles'

function ModulePad({
  module,
  seconds,
  disabled,
  send,
}: {
  module: BombModule
  seconds: number
  disabled: boolean
  send: (action: Record<string, unknown>) => void
}) {
  const [code, setCode] = useState('')
  const [holding, setHolding] = useState(false)
  const { puzzle } = module
  const locked = disabled || module.solved

  if (puzzle.kind === 'wires') {
    return (
      <div className="defuse-stack">
        {puzzle.wires.map((colour, wire) => (
          <button
            key={wire}
            type="button"
            className={`defuse-wire ${colour}`}
            disabled={locked || module.cut.includes(wire)}
            onClick={() => send({ type: 'cut', wire })}
          >
            Wire {wire + 1}: {colour}{module.cut.includes(wire) ? ' (cut)' : ''}
          </button>
        ))}
      </div>
    )
  }

  if (puzzle.kind === 'symbols') {
    return (
      <div className="defuse-keys">
        {puzzle.symbols.map((symbol) => (
          <button
            key={symbol}
            type="button"
            className="button button-secondary defuse-symbol"
            aria-label={`Symbol ${SYMBOL_NAMES[symbol]}`}
            aria-pressed={module.pressed.includes(symbol)}
            disabled={locked || module.pressed.includes(symbol)}
            onClick={() => send({ type: 'symbol', symbol })}
          >
            {symbol}
          </button>
        ))}
      </div>
    )
  }

  if (puzzle.kind === 'button') {
    return (
      <div className="defuse-stack">
        <p className={`defuse-wire ${puzzle.colour}`}>{puzzle.colour} button: {puzzle.label}</p>
        {holding ? (
          <button
            type="button"
            className="button button-danger"
            disabled={locked}
            onClick={() => {
              setHolding(false)
              send({ type: 'button', mode: 'hold', seconds })
            }}
          >
            Release now
          </button>
        ) : (
          <div className="defuse-keys">
            <button type="button" className="button button-primary" disabled={locked} onClick={() => send({ type: 'button', mode: 'tap' })}>
              Press once
            </button>
            <button type="button" className="button button-secondary" disabled={locked} onClick={() => setHolding(true)}>
              Start holding
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <form
      className="defuse-stack"
      onSubmit={(event) => {
        event.preventDefault()
        send({ type: 'code', code })
        setCode('')
      }}
    >
      <p>Batteries: {puzzle.batteries} · Lamp: {puzzle.lamp} · Serial: {puzzle.serial}</p>
      <input
        aria-label="Three-digit code"
        inputMode="numeric"
        autoComplete="off"
        maxLength={3}
        value={code}
        disabled={locked}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
      />
      <button type="submit" className="button button-primary" disabled={locked || code.length !== 3}>
        Enter code
      </button>
    </form>
  )
}

export default function BombDefusePhoneView({
  game,
  privateState,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as {
    stage: DefuseStage
    defuserId: string
    bombIndex: number
    remainingMs: number
    mistakes: number
    score: number
    teamWon: boolean | null
    notice: string
  }
  const priv = (privateState?.data ?? {}) as { modules?: BombModule[]; pages?: ModuleKind[] }
  const seconds = useSecondsLeft(data.remainingMs)
  const [openTab, setOpenTab] = useState<ModuleKind | null>(null)
  const isDefuser = data.defuserId === playerId
  const defuser = game.players.find((p) => p.id === data.defuserId)?.name ?? 'Player'
  const pages = MANUAL_PAGES.filter((page) => priv.pages?.includes(page.kind))

  const modules = isDefuser && data.stage === 'bomb' ? priv.modules ?? [] : []
  const titleOf = (kind: ModuleKind) => MANUAL_PAGES.find((page) => page.kind === kind)!.title
  // One part or page at a time fills the screen; the first unsolved one opens by itself.
  const tabs = isDefuser
    ? modules.map((module) => ({ kind: module.puzzle.kind, done: module.solved }))
    : pages.map((page) => ({ kind: page.kind, done: false }))
  const open = (tabs.find((tab) => tab.kind === openTab && !tab.done) ?? tabs.find((tab) => !tab.done) ?? tabs[0])?.kind
  const module = modules.find((entry) => entry.puzzle.kind === open)
  const page = isDefuser ? undefined : pages.find((entry) => entry.kind === open)

  return (
    <PhonePad
      label="Bomb Defuse controller"
      title={isDefuser ? 'You are the defuser' : `Help ${defuser}`}
      info={<><strong role="timer">{formatTimer(seconds)}</strong>{data.stage === 'bomb' ? ` · ${data.mistakes}/${MAX_MISTAKES} mistakes` : ''}</>}
      notice={data.notice}
    >
      {tabs.length > 1 ? (
        <div className="tabs" role="group" aria-label={isDefuser ? 'Parts of the bomb' : 'Manual pages'}>
          {tabs.map((tab) => (
            <button key={tab.kind} type="button" className={tab.kind === open ? 'is-open' : ''} aria-pressed={tab.kind === open}
              onClick={() => setOpenTab(tab.kind)}>{titleOf(tab.kind)}{tab.done ? ' ✓' : ''}</button>
          ))}
        </div>
      ) : null}
      {module ? (
        <fieldset key={`${data.bombIndex}-${module.puzzle.kind}`} className="defuse-module">
          <legend>{titleOf(module.puzzle.kind)}{module.solved ? ' ✓ solved' : ''}</legend>
          <ModulePad module={module} seconds={seconds} disabled={disabled} send={(action) => onAction({ ...action, bomb: data.bombIndex })} />
        </fieldset>
      ) : page ? (
        <article className="defuse-module">
          <h3>{page.title}</h3>
          <p>{page.intro}</p>
          <ol>{page.rules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        </article>
      ) : <p className="pad-message">{isDefuser ? 'Get ready. Say what you see; your team has the manual.' : 'Get ready. You will read the manual out loud.'}</p>}
    </PhonePad>
  )
}
