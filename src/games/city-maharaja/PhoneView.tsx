import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { Fit, PhonePad } from '../layout'
import { CITY_SPACES, moneyInr } from './board'
import { CityBoard, type CityData } from './CityBoard'

type Action = (payload: unknown) => void
type Tab = 'turn' | 'places' | 'trade'

function SelectPlace({ value, onChange, choices, label }: {
  value: number
  onChange: (value: number) => void
  choices: number[]
  label: string
}) {
  return (
    <label className="city-select">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(Number(event.target.value))}>
        <option value={-1}>None</option>
        {choices.map((index) => <option key={index} value={index}>{CITY_SPACES[index]!.name} ({CITY_SPACES[index]!.price ? moneyInr(CITY_SPACES[index]!.price!) : ''})</option>)}
      </select>
    </label>
  )
}

function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <div className="tabs city-tabs" role="tablist" aria-label="City Maharaja controls">
      {([['turn', 'Turn'], ['places', 'My places'], ['trade', 'Trade']] as const).map(([value, label]) => (
        <button key={value} type="button" className={tab === value ? 'is-open' : ''} role="tab" aria-selected={tab === value} onClick={() => onChange(value)}>{label}</button>
      ))}
    </div>
  )
}

export default function CityMaharajaPhoneView({ game, playerId, disabled, onAction }: {
  game: GenericPublicState
  playerId: string
  disabled: boolean
  onAction: Action
}) {
  const data = game.data as CityData
  const seat = game.players.findIndex((player) => player.id === playerId)
  const active = seat >= 0 && data.current === seat && !data.bankrupt[seat]
  const acting = seat === data.actingSeat
  const [tab, setTab] = useState<Tab>('turn')
  const [place, setPlace] = useState(-1)
  const [target, setTarget] = useState(-1)
  const [give, setGive] = useState([-1, -1, -1])
  const [get, setGet] = useState([-1, -1, -1])
  const [giveMoney, setGiveMoney] = useState(0)
  const [getMoney, setGetMoney] = useState(0)
  const mine = data.owners.flatMap((owner, index) => owner === seat ? [index] : [])
  const theirs = data.owners.flatMap((owner, index) => owner === target ? [index] : [])
  const send = (type: string, extra: Record<string, unknown> = {}) => onAction({ type, turn: data.turn, ...extra })
  const canAct = active && !disabled && acting
  const notice = data.stage === 'debt' && data.debt ? `${moneyInr(data.debt.amount)} due. Sell buildings, then places.` : data.notice

  if (data.stage === 'trade' && data.trade?.to === seat) {
    return (
      <PhonePad label="City Maharaja trade" title="Trade offer" notice={notice}>
        <div className="city-trade-summary">
          <span>{game.players[data.trade.from]!.name} gives: {data.trade.giveMoney ? moneyInr(data.trade.giveMoney) : '₹0'}{data.trade.givePlaces.length ? ` + ${data.trade.givePlaces.map((index) => CITY_SPACES[index]!.short).join(', ')}` : ''}</span>
          <span>You give: {data.trade.getMoney ? moneyInr(data.trade.getMoney) : '₹0'}{data.trade.getPlaces.length ? ` + ${data.trade.getPlaces.map((index) => CITY_SPACES[index]!.short).join(', ')}` : ''}</span>
        </div>
        <div className="choice-row">
          <button type="button" className="button button-secondary" disabled={disabled} onClick={() => send('decline', { offerId: data.trade!.id })}>No thanks</button>
          <button type="button" className="button button-primary" disabled={disabled} onClick={() => send('accept', { offerId: data.trade!.id })}>Accept trade</button>
        </div>
      </PhonePad>
    )
  }

  if (tab === 'places') {
    const selected = place >= 0 ? CITY_SPACES[place] : null
    return (
      <PhonePad label="Your City Maharaja places" title="My places" info={`${mine.length} owned`} notice={notice}>
        <Tabs tab={tab} onChange={setTab} />
        <SelectPlace value={place} onChange={setPlace} choices={mine} label="Place" />
        <div className="city-place-status">
          {selected ? <><strong>{selected.name}</strong><span>{data.buildings[place]} building{data.buildings[place] === 1 ? '' : 's'}</span></> : <span>Choose one of your places.</span>}
        </div>
        <div className="choice-row">
          <button type="button" className="button button-secondary" disabled={!canAct || disabled || place < 0} onClick={() => send('sell-building', { place })}>Sell building</button>
          <button type="button" className="button button-secondary" disabled={!canAct || disabled || place < 0} onClick={() => send('sell-place', { place })}>Sell place</button>
          <button type="button" className="button button-primary" disabled={!canAct || place < 0} onClick={() => send('build', { place })}>Build</button>
        </div>
      </PhonePad>
    )
  }

  if (tab === 'trade') {
    const targets = game.players.flatMap((player, index) => index === seat || data.bankrupt[index] ? [] : [index])
    return (
      <PhonePad label="City Maharaja trade" title="Make a trade" info={`${Math.max(0, 2 - data.offersUsed)} offers left`} notice={notice}>
        <Tabs tab={tab} onChange={setTab} />
        <label className="city-select"><span>Trade with</span>
          <select value={target} onChange={(event) => { setTarget(Number(event.target.value)); setGet([-1, -1, -1]) }}>
            <option value={-1}>Choose player</option>
            {targets.map((index) => <option key={index} value={index}>{game.players[index]!.name}</option>)}
          </select>
        </label>
        <div className="city-trade-fields">
          <div>{give.map((value, index) => <SelectPlace key={`give-${index}`} label={`You give ${index + 1}`} value={value} choices={mine} onChange={(next) => setGive((items) => items.map((item, i) => i === index ? next : item))} />)}</div>
          <div>{get.map((value, index) => <SelectPlace key={`get-${index}`} label={`You get ${index + 1}`} value={value} choices={theirs} onChange={(next) => setGet((items) => items.map((item, i) => i === index ? next : item))} />)}</div>
          <label className="city-money"><span>You add</span><input type="number" min={0} step={500} value={giveMoney} onChange={(event) => setGiveMoney(Number(event.target.value))} inputMode="numeric" /></label>
          <label className="city-money"><span>They add</span><input type="number" min={0} step={500} value={getMoney} onChange={(event) => setGetMoney(Number(event.target.value))} inputMode="numeric" /></label>
        </div>
        <button
          type="button"
          className="button button-primary"
          disabled={!canAct || data.stage !== 'action' || target < 0 || data.offersUsed >= 2}
          onClick={() => send('trade', {
            targetId: game.players[target]!.id,
            givePlaces: give.filter((index) => index >= 0),
            getPlaces: get.filter((index) => index >= 0),
            giveMoney,
            getMoney,
          })}
        >Offer trade</button>
      </PhonePad>
    )
  }

  return (
    <PhonePad
      label="City Maharaja turn"
      title={data.bankrupt[seat] ? 'You are out' : active ? data.stage === 'roll' ? 'Roll the dice' : data.stage === 'jam' ? 'Monsoon Jam' : data.stage === 'buy' ? 'Buy this place?' : data.stage === 'debt' ? 'Pay the debt' : 'Plan your turn' : `${game.players[data.current]?.name ?? 'Player'} is playing`}
      info={seat >= 0 ? moneyInr(data.money[seat]!) : undefined}
      notice={notice}
      board={<Fit ratio={10 / 6}><CityBoard game={game} compact /></Fit>}
    >
      <Tabs tab={tab} onChange={setTab} />
      {data.stage === 'roll' ? <button type="button" className="button button-primary" disabled={!active || disabled} onClick={() => send('roll')}>Roll two dice</button> : null}
      {data.stage === 'jam' ? (
        <div className="choice-row">
          <button type="button" className="button button-secondary" disabled={!active || disabled} onClick={() => send('miss')}>Miss this turn</button>
          <button type="button" className="button button-primary" disabled={!active || disabled || (data.money[seat] ?? 0) < 5000} onClick={() => send('pay-jam')}>Pay ₹5,000 and roll</button>
        </div>
      ) : null}
      {data.stage === 'buy' ? (
        <div className="choice-row">
          <button type="button" className="button button-secondary" disabled={!active || disabled} onClick={() => send('decline')}>Leave it</button>
          <button type="button" className="button button-primary" disabled={!active || disabled} onClick={() => send('buy')}>Buy it</button>
        </div>
      ) : null}
      {data.stage === 'debt' ? (
        <button type="button" className="button button-primary" disabled={!active || disabled} onClick={() => send('liquidate')}>Sell what is needed</button>
      ) : null}
      {data.stage === 'action' ? (
        <div className="choice-row">
          <button type="button" className="button button-secondary" disabled={!active || disabled} onClick={() => setTab('places')}>Build or sell</button>
          <button type="button" className="button button-secondary" disabled={!active || disabled || data.offersUsed >= 2} onClick={() => setTab('trade')}>Trade</button>
          <button type="button" className="button button-primary" disabled={!active || disabled} onClick={() => send('end-turn')}>End turn</button>
        </div>
      ) : null}
    </PhonePad>
  )
}
