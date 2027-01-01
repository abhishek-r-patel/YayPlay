import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { saveParticipant } from '../../lib/clientRoom'
import type { JoinResult } from '../../lib/clientRoom'
import { cancelSeatClaim, checkSeatClaim, listAwaySeats, requestSeat } from '../../lib/seatClaims'
import type { AwaySeat, SeatClaim } from '../../lib/seatClaims'
import { PlayerAvatar } from './PlayerAvatar'

export function SeatReturn({ roomCode, canConnect, verification, establish, onReturn, onCancel }: {
  roomCode: string; canConnect: boolean; verification: ReactNode;
  establish: () => Promise<string>; onReturn: (result: JoinResult) => Promise<void>; onCancel: () => void;
}) {
  const [seats, setSeats] = useState<AwaySeat[] | null>(null)
  const [selected, setSelected] = useState<AwaySeat | null>(null)
  const [claim, setClaim] = useState<SeatClaim | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [page, setPage] = useState(0)
  const returning = useRef(false)

  useEffect(() => {
    if (!canConnect) return
    let active = true
    setSeats(null)
    setError(null)
    const load = async () => {
      const id = await establish()
      const result = await listAwaySeats(roomCode)
      if (active) { setUserId(id); setSeats(result.seats); setPage(0) }
    }
    const timer = window.setTimeout(() => void load().catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load saved players.')
    }), 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [roomCode, canConnect, attempt])

  const returnToGame = async (approved: SeatClaim) => {
    if (approved.status !== 'approved') return
    if (approved.result.participant.playerId !== userId) throw new Error('The approval belongs to another player.')
    if (returning.current) return
    returning.current = true
    setBusy(true)
    try {
      saveParticipant(approved.result.participant)
      await onReturn(approved.result)
    } finally { returning.current = false; setBusy(false) }
  }

  useEffect(() => {
    if (claim?.status !== 'pending' || !userId) return
    let active = true
    let timer: number
    const poll = async () => {
      try {
        const next = await checkSeatClaim(claim.id, userId)
        if (!active) return
        if (next.roomCode !== roomCode || next.playerId !== claim.playerId) {
          throw new Error('The server returned another player’s request.')
        }
        setError(null)
        setClaim(next)
        if (next.status === 'approved') await returnToGame(next)
        if (next.status !== 'pending') return
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not check the host’s answer.')
      }
      if (active) timer = window.setTimeout(() => void poll(), 2500)
    }
    timer = window.setTimeout(() => void poll(), 2500)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => { active = false; window.clearTimeout(timer); window.clearInterval(clock) }
  }, [claim?.id, claim?.status, userId, roomCode])

  const ask = async () => {
    if (!selected || !userId || busy) return
    setBusy(true)
    setError(null)
    try {
      const next = await requestSeat(roomCode, selected.playerId)
      setClaim(next)
      await returnToGame(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not ask the host.')
    } finally { setBusy(false) }
  }

  const cancel = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      if (claim && userId) {
        const next = await cancelSeatClaim(claim.id, userId)
        if (next.status === 'approved') { setClaim(next); await returnToGame(next); return }
      }
      onCancel()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not cancel your request. Try again.')
    } finally { setBusy(false) }
  }

  return <section className="join-form seat-return" aria-labelledby="seat-return-title">
    <span className="eyebrow">ROOM {roomCode}</span>
    <h1 id="seat-return-title">{claim?.status === 'pending' ? 'Waiting for the host' :
      claim?.status === 'refused' ? 'The host said no' :
      claim?.status === 'expired' ? 'Your request timed out' :
      claim?.status === 'cancelled' ? 'This place is no longer available' :
      claim?.status === 'approved' ? 'Your place is ready' : 'Get back into the game'}</h1>
    {verification}
    {error && <p className="notice" role="alert">{error}</p>}
    {!claim && !selected && <>
      <p>Pick your name. The host will check it is you.</p>
      {!seats && !error && <p role="status">{canConnect ? 'Finding saved players…' : 'Complete the check to continue.'}</p>}
      {seats?.length === 0 && <p role="status">Everyone is still connected. Wait a minute and try again.</p>}
      {seats && <div className="seat-return-list">
        {seats.slice(page * 4, page * 4 + 4).map((seat) => <button key={seat.playerId} type="button" className="button button-secondary"
          onClick={() => setSelected(seat)}>
          <PlayerAvatar avatarId={seat.avatarId} color={seat.color} name={seat.name} />
          <span>{seat.name}</span>
        </button>)}
      </div>}
      {seats && seats.length > 4 && <div className="seat-return-pages" aria-label="Saved player pages">
        <button type="button" className="button button-secondary" disabled={page === 0}
          onClick={() => setPage((value) => value - 1)}>Previous</button>
        <span>{page + 1} / {Math.ceil(seats.length / 4)}</span>
        <button type="button" className="button button-secondary" disabled={(page + 1) * 4 >= seats.length}
          onClick={() => setPage((value) => value + 1)}>Next</button>
      </div>}
      {(error || seats?.length === 0) && <button type="button" className="button button-secondary"
        disabled={!canConnect} onClick={() => setAttempt((value) => value + 1)}>Try again</button>}
    </>}
    {!claim && selected && <>
      <PlayerAvatar avatarId={selected.avatarId} color={selected.color} name={selected.name} />
      <h2>{selected.name}, is this your place?</h2>
      <p>Your cards and score stay with this place.</p>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void ask()}>
        {busy ? 'Asking…' : 'Ask the host to let you back in'}
      </button>
      <button type="button" className="button button-secondary" disabled={busy} onClick={() => setSelected(null)}>Pick another name</button>
    </>}
    {claim?.status === 'pending' && <div role="status">
      <p>Ask the host to approve <strong>{claim.name}</strong>. Your game carries on while you wait.</p>
      <p>{Math.max(0, Math.ceil((claim.expiresAt - now) / 1000))} seconds left to answer.</p>
      {error && <p>Still checking. Your request has not been cancelled.</p>}
    </div>}
    {claim && claim.status !== 'pending' && claim.status !== 'approved' && <>
      <p role="status">{claim.reason || (claim.status === 'refused'
        ? 'Speak to the host before trying again.' : 'Your saved place has not been changed. You can try again.')}</p>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => {
        setClaim(null); setSelected(null); setAttempt((value) => value + 1)
      }}>Try again</button>
    </>}
    {claim?.status === 'approved' && <button type="button" className="button button-primary" disabled={busy}
      onClick={() => { setBusy(true); void returnToGame(claim).catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Could not return to the game.')
      }).finally(() => setBusy(false)) }}>Return to my game</button>}
    {claim?.status !== 'approved' && <button type="button" className="button button-secondary" disabled={busy}
      onClick={() => void cancel()}>{busy ? 'Please wait…' : 'Cancel'}</button>}
  </section>
}
