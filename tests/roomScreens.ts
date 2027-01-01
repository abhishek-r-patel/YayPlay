import type { Page } from '@playwright/test'
import { seats } from './gameStates'

const ME = seats(1)[0]!.id
const fake = (page: Page, file: string, body: string) =>
  page.route(`**/src/platform/${file}.ts`, (route) => route.fulfill({ contentType: 'application/javascript', body }))

/** A session that connects at once and shows whatever `show` sends it. */
const session = (name: string, methods: string) => `
  export class ${name} {
    constructor(_room, listeners) { window.showStatus = listeners.onUpdate }
    async connect() { window.showStatus(window.firstStatus) }
    async disconnect() {}
    ${methods.split(' ').map((method) => `${method}() {}`).join('\n')}
  }
`

async function fakeIdentity(page: Page) {
  await fake(page, 'components/lobby/useIdentity', `
    export const useIdentity = () => ({
      state: { phase: 'ready', userId: '${ME}' }, token: null, resetKey: 0, setToken() {}, async establish() { return '${ME}' }, async forget() {},
    })
  `)
}

const member = (seat: ReturnType<typeof seats>[number]) => ({ ...seat, role: 'player', requestedRole: 'player' })

const clientStatus = (state: object) => ({
  connected: true, expired: false, stale: false, linkDown: false, pending: false, canRetry: false,
  state: {
    revision: 1, gameId: 'game-1', members: seats(8).map(member), game: null, hand: null,
    genericGame: null, genericPrivate: null, standingsRevision: 1,
    standings: seats(8).map((seat, i) => ({ ...seat, wins: i })), ...state,
  },
})

const hostStatus = (state: object) => ({
  connected: true, members: seats(8).map(member), standings: [], game: null, localPlayerId: null, localHand: null,
  localPending: false, starting: false, transitioning: false, resultStatus: 'saved', resultError: null, skippable: [], canReplay: true, ...state,
})

const show = (page: Page, status: object) => page.evaluate((value) => {
  (Reflect.get(window, 'showStatus') as (status: object) => void)(value)
}, status)

/** Shows a game state and waits for its screen, which is loaded the first time it is needed. */
const board = (page: Page, status: (state: object) => object) => async (state: object) => {
  await show(page, status(state))
  await page.waitForFunction(() => !/Loading (game|controller|the)/.test(document.body.innerText))
}

const first = (page: Page, status: object) => page.addInitScript((value) => { Reflect.set(window, 'firstStatus', value) }, status)

/** The separate big-screen dashboard at /display. */
export async function openDashboard(page: Page) {
  await fakeIdentity(page)
  await fake(page, 'lib/clientDisplay', `
    export async function createDisplayPairing() { return { pairCode: 'PAR234' } }
    export async function checkDisplayPairing() { return { status: 'pending' } }
    export async function joinDisplay() { return { room: { id: 'room-1', code: 'ABC234' }, participant: {} } }
  `)
  await fake(page, 'lib/displaySession', session('DisplaySession', 'requestSync'))
  await first(page, clientStatus({}))
  await page.goto('/display')
  const returning = await page.evaluate(() => localStorage.getItem('yayplay.displayRoom') !== null)
  if (!returning) {
    await page.getByLabel('Room code').fill('ABC234')
    await page.getByRole('button', { name: 'Use this code' }).click()
  }
  await page.getByText('ROOM ABC234').first().waitFor()
  return board(page, clientStatus)
}

/** The host's own screen at /host. */
export async function openHost(page: Page) {
  await fakeIdentity(page)
  await fake(page, 'lib/hostRoom', `
    const room = async () => ({ id: 'room-1', code: 'ABC234', hostUserId: '${ME}' })
    export const createHostRoom = room, createPlayingHostRoom = room
    export async function approveDisplayPairing() {}
    export async function closeRoom() {}
    export async function kickMember() {}
    export async function returnToLobby() {}
    export async function setHostSeat() {}
    export async function setRoomLock() {}
    export const parseMembers = (value) => value
  `)
  await fake(page, 'lib/hostSession', session('HostSession',
    'requestSync notifyMemberRemoved lobby nextRound start dispatchLocal dispatchGenericLocal hostGameAction playAgain skipPlayer wake matchPayload'))
  await first(page, hostStatus({}))
  await page.goto('/host')
  await page.getByRole('button', { name: 'Create room' }).click()
  await page.getByRole('button', { name: 'End room' }).first().waitFor()
  return board(page, hostStatus)
}

/** A player's controller at /join, always seated as the first player. */
export async function openPhone(page: Page) {
  await fakeIdentity(page)
  await fake(page, 'lib/clientRoom', `
    export * from '/src/platform/lib/clientRoom.ts?original'
    const seat = { roomCode: 'ABC234', playerId: '${ME}', name: '${seats(1)[0]!.name}', color: '#b71c1c', avatarId: '01-cat', recoveryCode: 'RECOV234' }
    export const joinRoom = async () => ({ room: { id: 'room-1', code: 'ABC234' }, participant: seat })
    export const recoverRoom = joinRoom
    export const readParticipant = () => null
    export const isFinalJoinError = () => true
    export function forgetParticipant() {}
    export function saveParticipant() {}
    export const roomAvailable = async () => true
    export async function requestSeat() {}
    export async function leaveRoom() {}
    export async function updateMemberAppearance() {}
  `)
  await fake(page, 'lib/playerSession', session('PlayerSession', 'requestSync retry dispatch dispatchGeneric seat wake leaveMatch'))
  await first(page, clientStatus({}))
  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button', { name: 'Join room' }).click()
  await page.getByRole('button', { name: 'Leave room' }).waitFor()
  return board(page, clientStatus)
}

export type Fit = { problems: string[]; smallestText: number; smallest: string; filled: number }

/** Lists anything a person could not see without scrolling, and how much of the screen's height is used. */
export async function measureFit(page: Page): Promise<Fit> {
  return page.evaluate(async () => {
    // Two frames let the layout and any text fitting settle.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const problems = new Set<string>()
    const root = document.documentElement
    if (root.scrollHeight > innerHeight + 1) problems.add(`page scrolls down by ${root.scrollHeight - innerHeight}px`)
    if (root.scrollWidth > innerWidth + 1) problems.add(`page scrolls sideways by ${root.scrollWidth - innerWidth}px`)

    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} "${(el.textContent ?? '').trim().slice(0, 24)}"`
    let smallestText = Infinity
    let lowest = 0
    let smallest = ''
    for (const el of document.querySelectorAll('main *')) {
      if (el.closest('dialog, .visually-hidden, .yp-confetti-layer') || (el.closest('svg') && el.tagName !== 'svg')) continue
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      if (box.width < 2 || box.height < 2 || style.visibility === 'hidden' || style.clipPath !== 'none') continue
      if (/auto|scroll/.test(style.overflowY + style.overflowX) &&
        (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) problems.add(`${name(el)} scrolls`)
      const text = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())
      if (!text && !/^(button|svg|canvas|input)$/i.test(el.tagName)) continue
      if (text && parseFloat(style.fontSize) > 0 && parseFloat(style.fontSize) < smallestText) {
        smallestText = parseFloat(style.fontSize)
        smallest = name(el)
      }
      lowest = Math.max(lowest, box.bottom)
      if (box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || box.left < -1 || box.top < -1) problems.add(`${name(el)} is off the screen`)
      for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflow === 'visible') continue
        const edge = parent.getBoundingClientRect()
        if (box.right > edge.right + 2 || box.bottom > edge.bottom + 2 || box.left < edge.left - 2 || box.top < edge.top - 2) {
          problems.add(`${name(el)} is cut off by ${name(parent).split(' "')[0]}`)
        }
      }
    }
    const buttons = [...document.querySelectorAll('.pad-controls button, .hand-actions button, .live-tools button')]
      .map((el) => ({ el, box: el.getBoundingClientRect() })).filter(({ box }) => box.width > 2)
    for (const [i, a] of buttons.entries()) for (const b of buttons.slice(i + 1)) {
      if (Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 3 &&
        Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 3) problems.add(` covers `)
    }
    return { problems: [...problems], smallestText, smallest, filled: lowest / innerHeight }
  })
}
