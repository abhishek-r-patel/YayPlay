import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'
import { playThrough, seats, yunoScreens } from './gameStates'
import { measureFit, openDashboard } from './roomScreens'
import type { AwaySeat, SeatClaim } from '../src/platform/lib/seatClaims'

const OLD = '00000000-0000-4000-8000-000000000001'
const ME = '00000000-0000-4000-8000-000000000003'
const HOST = '00000000-0000-4000-8000-000000000099'
const ROOM = '00000000-0000-4000-8000-000000000010'
const CLAIM = '00000000-0000-4000-8000-000000000020'
const NAME = seats(1)[0]!.name
const away: AwaySeat = { playerId: OLD, name: NAME, color: '#b71c1c', avatarId: '01-cat' }

function backend() {
  return {
    seats: [away], claim: null as SeatClaim | null,
    checkError: false, moved: false, checks: 0, joins: [] as string[],
  }
}
type Backend = ReturnType<typeof backend>

async function mockRooms(context: BrowserContext, db: Backend, screen: object = {}) {
  const mock = (file: string, body: string) => context.route(`**/src/platform/${file}.ts`, (route) =>
    route.fulfill({ contentType: 'application/javascript', body }))
  await context.route('**/__seat_test_rpc', async (route) => {
    const { name, args, uid } = route.request().postDataJSON()
    let data: unknown = null
    let message: string | null = null
    if (name === 'yay_away_seats_v23') {
      data = { room: { id: ROOM, code: 'ABC234', contractVersion: 4 }, seats: db.seats }
    } else if (name === 'yay_request_seat_v23') {
      db.claim ??= { ...away, id: CLAIM, roomCode: 'ABC234', status: 'pending', expiresAt: Date.now() + 180000 }
      data = db.claim
    } else if (name === 'yay_seat_requests_v23') {
      data = db.claim?.status === 'pending' ? [db.claim] : []
    } else if (name === 'yay_answer_seat_claim_v23' && db.claim) {
      db.claim = args.p_allow ? {
        ...db.claim, status: 'approved', result: {
          room: { id: ROOM, code: 'ABC234', contractVersion: 4 },
          participant: { ...away, playerId: ME, roomCode: 'ABC234', contractVersion: 4 },
          role: 'player', requestedRole: 'player',
        },
      } : { ...db.claim, status: 'refused', reason: 'Speak to the host before trying again.' }
      db.moved = args.p_allow
      data = db.claim
    } else if (name === 'yay_check_seat_claim_v23') {
      db.checks++
      if (db.checkError) message = 'Could not reach the room. Still waiting for the host.'
      else data = db.claim
    } else if (name === 'yay_cancel_seat_claim_v23' && db.claim) {
      if (db.claim.status === 'pending') db.claim = { ...db.claim, status: 'cancelled' }
      data = db.claim
    } else if (name === 'yay_join_room_v23') {
      db.joins.push(uid)
      if (uid === OLD && db.moved) message = 'Your place moved to another phone'
      else data = {
        id: ROOM, code: 'ABC234', contractVersion: 4, playerId: uid,
        name: args.p_name, color: args.p_color, avatarId: args.p_avatar_id, role: 'player', requestedRole: 'player',
      }
    } else message = `Unexpected test RPC: ${name}`
    await route.fulfill({ json: { data, error: message ? { message } : null } })
  })
  await mock('lib/supabase', `
    export * from '/src/platform/lib/supabase.ts?original'
    export const getSupabase = () => ({ async rpc(name, args) {
      return (await fetch('/__seat_test_rpc', { method: 'POST',
        body: JSON.stringify({ name, args, uid: window.testUserId }) })).json()
    } })
  `)
  await mock('components/lobby/useIdentity', `
    import React from '/node_modules/.vite/deps/react.js'
    const { useState } = React
    import { deviceAuthStorage } from '/src/platform/lib/deviceStorage.ts'
    const host = location.pathname === '/host'
    const auth = deviceAuthStorage(host ? 'host' : 'player', 'legacy')
    const initial = auth.getItem() ?? (host ? '${HOST}' : '${ME}')
    auth.setItem('', initial)
    export function useIdentity() {
      const [id, setId] = useState(initial)
      window.testUserId = id
      return { state: id ? { phase: 'ready', userId: id } : { phase: 'beta-access' },
        token: null, resetKey: 0, setToken() {},
        async establish() {
          const next = id || crypto.randomUUID()
          auth.setItem('', next); window.testUserId = next; setId(next); return next
        },
        async forget() { auth.removeItem(); setId(null) },
      }
    }
  `)
  await mock('lib/clientRoom', `
    import { getSupabase } from '/src/platform/lib/supabase.ts'
    import { parseJoinResult, saveParticipant } from '/src/platform/lib/clientRoom.ts?original'
    export * from '/src/platform/lib/clientRoom.ts?original'
    export const codelessReturnEnabled = () => true
    export async function joinRoom(input) {
      const { data, error } = await getSupabase().rpc('yay_join_room_v23', {
        p_code: input.roomCode, p_name: input.name, p_color: input.color, p_role: input.role, p_avatar_id: input.avatarId,
      })
      if (error) throw new Error(error.message)
      const result = parseJoinResult(data, { ...input, recoveryCode: undefined, codeless: true })
      saveParticipant(result.participant)
      return result
    }
  `)
  await mock('lib/hostRoom', `
    const room = async () => ({ id: '${ROOM}', code: 'ABC234', hostUserId: '${HOST}', hostPlayerId: '${HOST}', contractVersion: 4 })
    export const createHostRoom = room, createPlayingHostRoom = room
    export async function closeRoom() {} export async function returnToLobby() {}
    export async function approveDisplayPairing() {} export async function kickMember() {}
    export async function setHostSeat() {} export async function setRoomLock() {}
    export const parseMembers = (value) => value
  `)
  await mock('lib/hostSession', `
    export class HostSession {
      constructor(room, listeners) { this.listeners = listeners }
      async connect() { this.listeners.onUpdate({
        connected: true, members: [], standings: [], game: null, localPlayerId: '${HOST}', localPending: false,
        starting: false, transitioning: false, skippable: [], ...(window.hostScreen ?? {}),
      }) }
      async disconnect() {} requestSync() {} wake() {} matchPayload() { return null }
    }
  `)
  await mock('lib/playerSession', `
    export class PlayerSession {
      constructor(result, listeners) { this.result = result; this.listeners = listeners }
      async connect() {
        window.connectedCount = (window.connectedCount ?? 0) + 1
        this.listeners.onUpdate({
          connected: true, expired: false, linkDown: false, pending: false,
          state: { members: [{ id: this.result.participant.playerId, name: this.result.participant.name,
            color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player' }],
            game: null, hand: null, standings: [], ...(window.clientScreen ?? {}) },
        })
      }
      async disconnect() {} requestSync() {} wake() {} dispatch() {} dispatchGeneric() {}
    }
  `)
  await context.addInitScript((state) => {
    Reflect.set(window, 'clientScreen', state)
    localStorage.setItem('yayplay.view', '2d')
    localStorage.setItem('yayplay.sound', 'off')
  }, JSON.parse(JSON.stringify(screen).replaceAll(OLD, ME)))
}

async function ask(page: Page) {
  await page.goto('/join/ABC234')
  await page.getByRole('button', { name: 'I was already playing', exact: true }).click()
  await page.getByRole('button', { name: NAME, exact: true }).click()
  await page.getByRole('button', { name: 'Ask the host to let you back in' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for the host' })).toBeVisible()
}

test('all return screens fit a small phone, including ten saved names and refusal/expiry', async ({ context, page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const db = backend()
  db.seats = Array.from({ length: 10 }, (_, index) => ({
    ...away, playerId: `00000000-0000-4000-8000-0000000000${String(index + 1).padStart(2, '0')}`,
    name: index === 0 ? NAME : `Long-Named Player ${index + 1}`,
  }))
  await mockRooms(context, db)
  await page.goto('/join/ABC234')
  await page.getByRole('button', { name: 'I was already playing', exact: true }).click()
  await expect(page.getByRole('button', { name: NAME, exact: true })).toBeVisible()
  expect((await measureFit(page)).problems).toEqual([])
  expect(await page.locator('.seat-return button').evaluateAll((buttons) =>
    buttons.every((button) => button.getBoundingClientRect().height >= 44))).toBe(true)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Long-Named Player 5', exact: true })).toBeVisible()
  expect((await measureFit(page)).problems).toEqual([])
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await page.getByRole('button', { name: NAME, exact: true }).click()
  expect((await measureFit(page)).problems).toEqual([])
  await page.getByRole('button', { name: 'Ask the host to let you back in' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for the host' })).toBeVisible()
  expect((await measureFit(page)).problems).toEqual([])
  db.claim = { ...db.claim!, status: 'refused', reason: 'Speak to the host before trying again.' }
  await expect(page.getByRole('heading', { name: 'The host said no' })).toBeVisible()
  expect((await measureFit(page)).problems).toEqual([])
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await page.getByRole('button', { name: NAME, exact: true }).click()
  db.claim = null
  await page.getByRole('button', { name: 'Ask the host to let you back in' }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for the host' })).toBeVisible()
  db.claim = { ...db.claim!, status: 'expired', reason: 'Your saved place has not been changed.' }
  await expect(page.getByRole('heading', { name: 'Your request timed out' })).toBeVisible()
  expect((await measureFit(page)).problems).toEqual([])
})

test('empty and offline requests are clear, retryable, and cancellation does not join', async ({ context, page }) => {
  const db = backend()
  db.seats = []
  await mockRooms(context, db)
  await page.goto('/join/ABC234')
  await page.getByRole('button', { name: 'I was already playing', exact: true }).click()
  await expect(page.getByText('Everyone is still connected. Wait a minute and try again.')).toBeVisible()
  db.seats = [away]
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await page.getByRole('button', { name: NAME, exact: true }).click()
  await page.getByRole('button', { name: 'Ask the host to let you back in' }).click()
  db.checkError = true
  await expect(page.getByRole('alert').filter({ hasText: 'Could not reach' })).toBeVisible()
  await expect(page.getByText('Still checking. Your request has not been cancelled.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Join the party' })).toBeVisible()
  expect(db.claim?.status).toBe('cancelled')
  expect(db.joins).toEqual([])
})

for (const gameKey of ['yuno', 'bluff-cheat']) {
  test(`host approval returns the private ${gameKey} controller without a place code`, async ({ browser, context, page }) => {
    const db = backend()
    const yuno = gameKey === 'yuno' ? yunoScreens(2, 7).find((entry) => entry.label === 'my turn')! : null
    const generic = gameKey !== 'yuno' ? playThrough('bluff-cheat', {}, 2).find((entry) => {
      const hand = entry.secrets[OLD]?.data.hand
      return entry.game.phase === 'playing' && Array.isArray(hand) && hand.length > 0
    })! : null
    const screen = yuno ? { game: yuno.game, hand: yuno.hand } :
      { genericGame: generic!.game, genericPrivate: generic!.secrets[OLD] }
    await mockRooms(context, db)
    await page.goto('/host')
    await page.getByRole('button', { name: 'Create room' }).click()
    const phoneContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4178' })
    try {
      await mockRooms(phoneContext, db, screen)
      const phone = await phoneContext.newPage()
      await ask(phone)
      await expect(page.getByRole('button', { name: 'Let them back in' })).toBeVisible({ timeout: 10000 })
      await page.getByRole('button', { name: 'Let them back in' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('button', { name: 'No', exact: true })).toBeFocused()
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('Enter')
      await expect(phone.locator('.phone-live-shell')).toBeVisible()
      await phone.waitForFunction(() => !/Loading controller/.test(document.body.innerText))
      const hand = yuno ? phone.locator('.phone-game-hand-col') : phone.getByRole('group', { name: 'Your cards' })
      const before = await hand.innerText()
      const score = await phone.locator(yuno ? '.phone-table-line' : '.pad-head').innerText()
      expect(before.length).toBeGreaterThan(10)
      await expect(phone.getByText('My place code', { exact: false })).toHaveCount(0)
      await phone.reload()
      await expect(phone.locator('.phone-live-shell')).toBeVisible()
      await phone.waitForFunction(() => !/Loading controller/.test(document.body.innerText))
      expect(await hand.innerText()).toBe(before)
      expect(await phone.locator(yuno ? '.phone-table-line' : '.pad-head').innerText()).toBe(score)
      expect(await phone.evaluate(() => localStorage.getItem('yayplay.participant'))).not.toContain('recoveryCode')
    } finally { await phoneContext.close() }
  })
}

test('the private host player tab can approve, and the old phone cannot duplicate the seat', async ({ browser, context, page }) => {
  const db = backend()
  await mockRooms(context, db)
  await page.setViewportSize({ width: 960, height: 540 })
  const hostScreen = yunoScreens(2, 7)[0]!
  const hostGame = JSON.parse(JSON.stringify(hostScreen.game).replaceAll(OLD, HOST).replaceAll(seats(2)[1]!.id, OLD))
  await context.addInitScript(({ game, localHand }) => { Reflect.set(window, 'hostScreen', { game, localHand }) },
    { game: hostGame, localHand: hostScreen.hand })
  await page.goto('/host')
  await page.getByRole('button', { name: 'Create room' }).click()
  const controller = await context.newPage()
  const href = await page.getByRole('link', { name: 'Open player tab' }).getAttribute('href')
  await controller.goto(href!)
  await expect(controller.locator('.phone-game-hand-col')).toBeVisible()
  const phoneContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4178' })
  const oldContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4178' })
  try {
    await mockRooms(phoneContext, db)
    await ask(await phoneContext.newPage())
    await expect(controller.getByRole('button', { name: 'Let them back in' })).toBeVisible({ timeout: 10000 })
    expect((await measureFit(page)).problems).toEqual([])
    await controller.getByRole('button', { name: 'Let them back in' }).click()
    await expect(controller.getByRole('button', { name: 'Let them back in' })).toHaveCount(0)
    expect(db.claim?.status).toBe('approved')
    await mockRooms(oldContext, db)
    await oldContext.addInitScript(({ old, seat }) => {
      localStorage.setItem('yayplay.auth.player', JSON.stringify({ value: old, lastUsed: Date.now() }))
      localStorage.setItem('yayplay.participant', JSON.stringify({ value: JSON.stringify(seat), lastUsed: Date.now() }))
    }, { old: OLD, seat: { ...away, roomCode: 'ABC234', contractVersion: 4 } })
    const oldPhone = await oldContext.newPage()
    await oldPhone.goto('/join/ABC234')
    await expect(oldPhone.getByRole('heading', { name: 'Your place moved to another phone' })).toBeVisible()
    expect(db.joins.filter((id) => id === OLD)).toHaveLength(1)
    expect(await oldPhone.evaluate(() => Reflect.get(window, 'connectedCount') ?? 0)).toBe(0)
    await oldPhone.getByRole('button', { name: 'Join as someone new' }).click()
    await oldPhone.getByLabel('Player name').fill('Leo')
    await oldPhone.getByRole('button', { name: 'Join room', exact: true }).click()
    await expect(oldPhone.getByText('Hi, Leo!')).toBeVisible()
    expect(db.joins.at(-1)).not.toBe(OLD)
  } finally { await phoneContext.close(); await oldContext.close() }
})

test('TV boards never show host-only return requests', async ({ context, page }) => {
  const db = backend()
  db.claim = { ...away, id: CLAIM, roomCode: 'ABC234', status: 'pending', expiresAt: Date.now() + 180000 }
  await mockRooms(context, db)
  await page.setViewportSize({ width: 960, height: 540 })
  const show = await openDashboard(page)
  await show({ game: yunoScreens(2, 7)[0]!.game })
  await expect(page.getByRole('button', { name: 'Let them back in' })).toHaveCount(0)
  await expect(page.getByRole('complementary', { name: 'Player return requests' })).toHaveCount(0)
  expect((await measureFit(page)).problems).toEqual([])
})
