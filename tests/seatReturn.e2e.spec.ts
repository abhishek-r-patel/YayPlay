import { expect, test } from '@playwright/test'
import type { BrowserContext } from '@playwright/test'
import { playThrough, yunoScreens } from './gameStates'

const ME = '00000000-0000-4000-8000-000000000001'
const ROOM = '00000000-0000-4000-8000-000000000010'

async function mockRooms(context: BrowserContext) {
  const mock = (file: string, body: string) => context.route(`**/src/platform/${file}.ts`, (route) =>
    route.fulfill({ contentType: 'application/javascript', body }))
  await mock('components/lobby/useIdentity', `
    import { deviceAuthStorage } from '/src/platform/lib/deviceStorage.ts'
    const role = location.pathname === '/host' ? 'host' : location.pathname === '/display' ? 'display' : 'player'
    const auth = deviceAuthStorage(role, 'sb-test-auth-token')
    auth.setItem('', auth.getItem() ?? '${ME}')
    export const useIdentity = () => ({
      state: { phase: 'ready', userId: '${ME}' }, token: null, resetKey: 0, setToken() {},
      async establish() { return '${ME}' }, async forget() { auth.removeItem() },
    })
  `)
  await mock('lib/clientRoom', `
    import { saveParticipant } from '/src/platform/lib/clientRoom.ts?saved'
    export * from '/src/platform/lib/clientRoom.ts?saved'
    export async function joinRoom(input) {
      window.lastJoin = input
      const participant = { ...input, name: input.name || 'Mia', recoveryCode: 'ABCD2345' }
      saveParticipant(participant)
      return { room: { id: '${ROOM}', code: input.roomCode, contractVersion: 4 }, participant, role: 'player', requestedRole: 'player' }
    }
    export async function leaveRoom() { window.leftSeat = true }
  `)
  await mock('lib/hostRoom', `
    export const createHostRoom = async () => ({ id: '${ROOM}', code: 'ABC234', hostUserId: '${ME}', contractVersion: 4 })
    export const createPlayingHostRoom = createHostRoom
    export async function closeRoom() { window.closedRoom = true }
    export async function returnToLobby() {}
    export async function approveDisplayPairing() {}
    export async function kickMember() {}
    export async function setHostSeat() {}
    export async function setRoomLock() {}
    export const parseMembers = (value) => value
  `)
  await mock('lib/hostCheckpoint', `
    export * from '/src/platform/lib/hostCheckpoint.ts?saved'
    export async function loadHostCheckpoint() { return { status: 'none', roomCode: 'ABC234', locked: false } }
    export async function claimHostGeneration() { return 2 }
    export async function clearHostCheckpoint() {}
  `)
  const session = (name: string, host: boolean) => `
    export class ${name} {
      constructor(room, listeners) { this.roomId = room.room?.id; this.listeners = listeners }
      async connect() {
        window.connectedCount = (window.connectedCount ?? 0) + 1
        this.listeners.onUpdate(${host ? `{
          connected: true, members: [], standings: [], game: null, localPlayerId: null,
          localHand: null, localPending: false, starting: false, transitioning: false, skippable: []
        }` : `{
          connected: true, expired: Boolean(window.roomExpired), linkDown: false, pending: false,
          state: { members: [{ id: '${ME}', name: 'Mia', color: '#b71c1c', avatarId: '01-cat', role: 'player', requestedRole: 'player' }],
            game: null, hand: null, standings: [], ...(window.clientScreen ?? {}) }
        }`})
      }
      async disconnect() { window.disconnectedCount = (window.disconnectedCount ?? 0) + 1 }
      async leaveMatch() {}
      requestSync() {} wake() {} matchPayload() { return null }
    }
  `
  await mock('lib/playerSession', session('PlayerSession', false))
  await mock('lib/hostSession', session('HostSession', true))
  await mock('lib/displaySession', session('DisplaySession', false))
  await mock('lib/clientDisplay', `
    export async function createDisplayPairing() { return { pairCode: 'PAR234' } }
    export async function checkDisplayPairing() { return { status: 'pending' } }
    export async function joinDisplay(code) {
      return { room: { id: '${ROOM}', code, contractVersion: 4 }, participant: {} }
    }
  `)
}

for (const fallback of [false, true]) {
  test(`only one host tab connects, and takeover stops the old tab (${fallback ? 'BroadcastChannel' : 'Web Locks'})`, async ({ context }) => {
    if (fallback) await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
    await mockRooms(context)
    const first = await context.newPage()
    await first.goto('/host')
    await first.getByRole('button', { name: 'Create room' }).click()
    await expect(first.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
    const second = await context.newPage()
    await second.goto('/host')
    await expect(second.getByRole('heading', { name: 'Already open in another tab' })).toBeVisible()
    expect(await second.evaluate(() => Reflect.get(window, 'connectedCount') ?? 0)).toBe(0)
    await second.getByRole('button', { name: 'Use this tab instead' }).click()
    await expect(second.getByRole('button', { name: 'Go back to room' })).toBeVisible()
    await expect(first.getByRole('heading', { name: 'Already open in another tab' })).toBeVisible()
    expect(await first.evaluate(() => Reflect.get(window, 'disconnectedCount'))).toBe(1)
    await second.getByRole('button', { name: 'Go back to room' }).click()
    await expect(second.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
  })
}

test('closing and reopening a player tab returns from the room link, but /join and home ask first', async ({ context }) => {
  await mockRooms(context)
  const first = await context.newPage()
  await first.goto('/join/ABC234')
  await first.getByLabel('Player name').fill('Mia')
  await first.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(first.getByText('Hi, Mia!')).toBeVisible()
  await first.close()
  const next = await context.newPage()
  await next.goto('/join')
  await expect(next.getByRole('button', { name: 'Back to room ABC234 as Mia' })).toBeVisible()
  expect(await next.evaluate(() => Reflect.get(window, 'connectedCount') ?? 0)).toBe(0)
  await next.goto('/')
  await expect(next.getByRole('link', { name: 'Back to room ABC234 as Mia' })).toBeVisible()
  await next.getByRole('link', { name: 'Back to room ABC234 as Mia' }).click()
  await expect(next.getByText('Hi, Mia!')).toBeVisible()
  expect(await next.evaluate(() => Reflect.get(window, 'connectedCount'))).toBe(1)
})

test('Not you forgets locally without freeing the old seat; leaving frees it', async ({ context }) => {
  await mockRooms(context)
  const page = await context.newPage()
  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Mia')
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByText('Hi, Mia!')).toBeVisible()
  await page.goto('/join')
  await page.getByRole('button', { name: 'Not you?', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Back to room ABC234 as Mia' })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('yayplay.participant'))).toBeNull()
  expect(await page.evaluate(() => Reflect.get(window, 'leftSeat') ?? false)).toBe(false)
  await page.getByLabel('Player name').fill('Leo')
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByText('Hi, Leo!')).toBeVisible()
  await page.getByRole('button', { name: 'Leave room', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Join the party' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('yayplay.participant'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('yayplay.auth.player'))).toBeNull()
  expect(await page.evaluate(() => Reflect.get(window, 'leftSeat'))).toBe(true)
})

test('host refresh restores automatically; a reopened tab asks and can end the saved room', async ({ context }) => {
  await mockRooms(context)
  const first = await context.newPage()
  await first.goto('/host')
  await first.getByRole('button', { name: 'Create room' }).click()
  await expect(first.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
  await first.reload()
  await expect(first.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
  await first.close()
  const next = await context.newPage()
  await next.goto('/host')
  await expect(next.getByRole('button', { name: 'Go back to room' })).toBeVisible()
  expect(await next.evaluate(() => Reflect.get(window, 'connectedCount') ?? 0)).toBe(0)
  await next.getByRole('button', { name: 'End it and start a new one' }).click()
  await expect(next.getByRole('button', { name: 'Create room' })).toBeVisible()
  expect(await next.evaluate(() => localStorage.getItem('yayplay.hostRoom'))).toBeNull()
  expect(await next.evaluate(() => localStorage.getItem('yayplay.auth.host'))).toBeNull()
})

test('host, player and TV tabs on the same device do not block each other', async ({ context }) => {
  await mockRooms(context)
  const host = await context.newPage()
  const player = await context.newPage()
  const tv = await context.newPage()
  await host.goto('/host')
  await host.getByRole('button', { name: 'Create room' }).click()
  await player.goto('/join/ABC234')
  await expect(player.getByRole('button', { name: 'Join room', exact: true })).toBeVisible()
  await expect(host.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
  await tv.goto('/display')
  await tv.getByLabel('Room code').fill('ABC234')
  await tv.getByRole('button', { name: 'Use this code' }).click()
  await expect(tv.getByRole('button', { name: 'Disconnect', exact: true })).toBeVisible()
  await tv.close()
  const reopened = await context.newPage()
  await reopened.goto('/display')
  await expect(reopened.getByRole('button', { name: 'Disconnect', exact: true })).toBeVisible()
  await expect(host.getByRole('button', { name: 'End room', exact: true }).first()).toBeVisible()
})

test('a second player tab cannot connect until it takes over the saved seat', async ({ context }) => {
  await mockRooms(context)
  const first = await context.newPage()
  await first.goto('/join/ABC234')
  await first.getByLabel('Player name').fill('Mia')
  await first.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(first.getByText('Hi, Mia!')).toBeVisible()
  const second = await context.newPage()
  await second.goto('/join/ABC234')
  await expect(second.getByRole('heading', { name: 'Already open in another tab' })).toBeVisible()
  expect(await second.evaluate(() => Reflect.get(window, 'connectedCount') ?? 0)).toBe(0)
  await second.getByRole('button', { name: 'Use this tab instead' }).click()
  await expect(second.getByText('Hi, Mia!')).toBeVisible()
  await expect(first.getByRole('heading', { name: 'Already open in another tab' })).toBeVisible()
})

test('home Not you opens a fresh join form without freeing the saved seat', async ({ context }) => {
  await mockRooms(context)
  const page = await context.newPage()
  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Mia')
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByText('Hi, Mia!')).toBeVisible()
  await page.goto('/')
  await page.getByRole('link', { name: 'Not you?', exact: true }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('yayplay.participant'))).toBeNull()
  await expect(page.getByLabel('Player name')).toHaveValue('')
  expect(await page.evaluate(() => localStorage.getItem('yayplay.auth.player'))).toBeNull()
  expect(await page.evaluate(() => Reflect.get(window, 'leftSeat') ?? false)).toBe(false)
})

test('a room-ended update forgets the seat and sign-in', async ({ context }) => {
  await context.addInitScript(() => { Reflect.set(window, 'roomExpired', true) })
  await mockRooms(context)
  const page = await context.newPage()
  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Mia')
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'This room is closed' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('yayplay.participant'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('yayplay.auth.player'))).toBeNull()
})

test('a host removal refuses automatic return and forgets the old identity', async ({ context }) => {
  await mockRooms(context)
  const page = await context.newPage()
  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Mia')
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByText('Hi, Mia!')).toBeVisible()
  await context.route('**/src/platform/lib/clientRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript', body: `
      export * from '/src/platform/lib/clientRoom.ts?saved'
      export async function joinRoom() { throw new Error('Removed from this room by the host.') }
    `,
  }))
  await page.goto('/join/ABC234')
  await expect(page.getByRole('alert')).toContainText('Removed from this room')
  await expect(page.getByRole('button', { name: 'Back to room ABC234 as Mia' })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('yayplay.participant'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('yayplay.auth.player'))).toBeNull()
})

for (const phase of ['my turn', 'finished']) {
  test(`a reopened yUno seat receives the same hand and score (${phase})`, async ({ context }) => {
    const screen = yunoScreens(2, 7).find((entry) => entry.label === phase)!
    await context.addInitScript((state) => { Reflect.set(window, 'clientScreen', state) }, { game: screen.game, hand: screen.hand })
    await mockRooms(context)
    const first = await context.newPage()
    await first.goto('/join/ABC234')
    await first.getByLabel('Player name').fill('Mia')
    await first.getByRole('button', { name: 'Join room', exact: true }).click()
    await expect(first.locator('.phone-live-shell')).toBeVisible()
    const before = await first.locator('.phone-game-hand-col').innerText()
    const score = await first.locator('.phone-table-line').innerText()
    await first.close()
    const next = await context.newPage()
    await next.goto('/join/ABC234')
    await expect(next.locator('.phone-live-shell')).toBeVisible()
    expect(await next.locator('.phone-game-hand-col').innerText()).toBe(before)
    expect(await next.locator('.phone-table-line').innerText()).toBe(score)
    const rejoined = await next.evaluate(() => Reflect.get(window, 'lastJoin') as Record<string, unknown>)
    expect(rejoined).toMatchObject({ playerId: ME })
    expect(rejoined.recoveryCode).toBeUndefined()
    expect(await next.evaluate(() => JSON.stringify(localStorage))).not.toContain('card-0')
  })
}

test('a reopened Bluff / Cheat controller gets its private hand back', async ({ context }) => {
  const screen = playThrough('bluff-cheat', {}, 2).find((entry) => entry.secrets[ME])!
  await context.addInitScript((state) => { Reflect.set(window, 'clientScreen', state) },
    { genericGame: screen.game, genericPrivate: screen.secrets[ME] })
  await mockRooms(context)
  const first = await context.newPage()
  await first.goto('/join/ABC234')
  await first.getByLabel('Player name').fill('Mia')
  await first.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(first.locator('.phone-live-shell')).toBeVisible()
  await first.waitForFunction(() => !document.body.innerText.includes('Loading controller'))
  const before = await first.locator('.phone-live-shell').innerText()
  await first.close()
  const next = await context.newPage()
  await next.goto('/join/ABC234')
  await expect(next.locator('.phone-live-shell')).toBeVisible()
  await next.waitForFunction(() => !document.body.innerText.includes('Loading controller'))
  expect(await next.locator('.phone-live-shell').innerText()).toBe(before)
})
