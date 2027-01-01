import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../platform/lib/supabase', () => ({ getSupabase: () => ({ rpc: fake.rpc }) }))
import {
  answerSeatClaim, cancelSeatClaim, checkSeatClaim, listAwaySeats,
  listSeatRequests, parseSeatClaim, requestSeat,
} from '../platform/lib/seatClaims'

const ROOM = '00000000-0000-4000-8000-000000000010'
const OLD = '00000000-0000-4000-8000-000000000002'
const ME = '00000000-0000-4000-8000-000000000003'
const CLAIM = '00000000-0000-4000-8000-000000000020'
const seat = { playerId: OLD, name: 'Rose', color: '#b71c1c', avatarId: '01-cat' }
const pending = { ...seat, id: CLAIM, roomCode: 'ABC234', status: 'pending', expiresAt: 180000 }
const approved = {
  ...pending, status: 'approved', result: {
    room: { id: ROOM, code: 'ABC234', contractVersion: 4 },
    participant: { ...seat, playerId: ME, roomCode: 'ABC234', contractVersion: 4 },
    role: 'player', requestedRole: 'player',
  },
}
beforeEach(() => fake.rpc.mockReset())
afterEach(() => vi.unstubAllEnvs())

describe('host-approved seat return', () => {
  it('loads validated away seats without accepting duplicate or malformed names', async () => {
    fake.rpc.mockResolvedValueOnce({ data: {
      room: { id: ROOM, code: 'ABC234', contractVersion: 4 }, seats: [seat],
    }, error: null })
    expect((await listAwaySeats('ABC234')).seats).toEqual([seat])
    fake.rpc.mockResolvedValueOnce({ data: {
      room: { id: ROOM, code: 'ABC234', contractVersion: 4 }, seats: [seat, seat],
    }, error: null })
    await expect(listAwaySeats('ABC234')).rejects.toThrow('duplicate')
    fake.rpc.mockResolvedValueOnce({ data: {
      room: { id: ROOM, code: 'ABC234', contractVersion: 4 }, seats: [{ ...seat, name: ' ' }],
    }, error: null })
    await expect(listAwaySeats('ABC234')).rejects.toThrow('invalid saved player')
  })

  it('rejects invalid caller input before making a request', async () => {
    await expect(requestSeat('bad', OLD)).rejects.toThrow('valid saved player')
    await expect(checkSeatClaim(CLAIM, 'bad')).rejects.toThrow('Invalid return request')
    expect(fake.rpc).not.toHaveBeenCalled()
  })

  it('checks the requested seat and room rather than accepting another response', async () => {
    fake.rpc.mockResolvedValueOnce({ data: pending, error: null })
    expect(await requestSeat('ABC234', OLD)).toEqual(pending)
    fake.rpc.mockResolvedValueOnce({ data: { ...pending, playerId: ME }, error: null })
    await expect(requestSeat('ABC234', OLD)).rejects.toThrow('another return request')
    fake.rpc.mockResolvedValueOnce({ data: { ...pending, roomCode: 'DEF234' }, error: null })
    await expect(requestSeat('ABC234', OLD)).rejects.toThrow('another return request')
  })

  it('accepts approval only for the asking identity and strips unexpected private fields', async () => {
    fake.rpc.mockResolvedValueOnce({ data: {
      ...approved, hand: ['private'], result: {
        ...approved.result, participant: { ...approved.result.participant, recoveryCode: 'ABCD2345' },
      },
    }, error: null })
    const claim = await checkSeatClaim(CLAIM, ME)
    expect(claim).toEqual(approved)
    expect(claim).not.toHaveProperty('hand')
    fake.rpc.mockResolvedValueOnce({ data: approved, error: null })
    await expect(checkSeatClaim(CLAIM, OLD)).rejects.toThrow('another player')
  })

  it('rejects corrupt approved room details and unknown request states', () => {
    expect(() => parseSeatClaim({ ...pending, status: 'maybe' })).toThrow('invalid return-request status')
    expect(() => parseSeatClaim({ ...pending, expiresAt: Infinity })).toThrow('invalid return-request details')
    expect(() => parseSeatClaim({
      ...approved, result: { ...approved.result, room: { ...approved.result.room, code: 'DEF234' } },
    })).toThrow('invalid room details')
    expect(() => parseSeatClaim({
      ...approved, result: { ...approved.result, participant: { ...approved.result.participant, contractVersion: 2 } },
    })).toThrow('another player')
  })

  it('handles an approval winning the race with cancellation', async () => {
    fake.rpc.mockResolvedValueOnce({ data: approved, error: null })
    expect(await cancelSeatClaim(CLAIM, ME)).toEqual(approved)
    expect(fake.rpc).toHaveBeenCalledWith('yay_cancel_seat_claim_v23', { p_claim_id: CLAIM })
  })

  it('shows server refusals, expiry and authorization errors instead of reporting success', async () => {
    for (const status of ['refused', 'expired', 'cancelled']) {
      fake.rpc.mockResolvedValueOnce({ data: { ...pending, status, reason: 'The place did not move.' }, error: null })
      expect((await checkSeatClaim(CLAIM, ME)).status).toBe(status)
    }
    fake.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Not authorized' } })
    await expect(checkSeatClaim(CLAIM, ME)).rejects.toThrow('Not authorized')
  })

  it('accepts only waiting host requests and answers the exact request', async () => {
    fake.rpc.mockResolvedValueOnce({ data: [pending], error: null })
    expect(await listSeatRequests(ROOM)).toEqual([pending])
    fake.rpc.mockResolvedValueOnce({ data: [approved], error: null })
    await expect(listSeatRequests(ROOM)).rejects.toThrow('invalid waiting requests')
    fake.rpc.mockResolvedValueOnce({ data: { ...pending, status: 'refused' }, error: null })
    expect((await answerSeatClaim(ROOM, CLAIM, false)).status).toBe('refused')
    expect(fake.rpc).toHaveBeenLastCalledWith('yay_answer_seat_claim_v23', {
      p_room_id: ROOM, p_claim_id: CLAIM, p_allow: false,
    })
  })

  it('explains an unapplied contract without silently changing to old recovery', async () => {
    fake.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Missing function' } })
    await expect(listAwaySeats('ABC234')).rejects.toThrow('not available yet')
    expect(fake.rpc).toHaveBeenCalledTimes(1)
  })
})
