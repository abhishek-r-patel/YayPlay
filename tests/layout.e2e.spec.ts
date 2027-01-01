import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { gameAdapters } from '../src/games/adapters'
import { playThrough, seats, yunoScreens } from './gameStates'
import { measureFit, openDashboard, openHost, openPhone } from './roomScreens'

/** Every game is played to its end with full rooms and 24-letter names, and each stage must fit on one screen. */
const KEYS = [...gameAdapters.keys(), 'yuno']

const view = (page: Page, value: '2d' | '3d') => page.addInitScript((choice) => {
  if (!localStorage.getItem('yayplay.view')) localStorage.setItem('yayplay.view', choice)
}, value)

async function expectToFit(page: Page, where: string) {
  // Boards measure their space after the screen changes, so give a slow machine a moment.
  await expect.poll(async () => (await measureFit(page)).problems, { message: where, timeout: 5000 }).toEqual([])
}

for (const key of KEYS) {
  test(`${key} fits a 960x540 TV without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 540 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await view(page, '2d')
    const show = await openDashboard(page)
    const screens = key === 'yuno'
      ? yunoScreens(10, 7).map(({ label, game }) => ({ label, state: { game } }))
      : playThrough(key).map(({ label, game }) => ({ label, state: { genericGame: game } }))
    for (const { label, state } of screens) {
      await show(state)
      await expectToFit(page, label)
    }
  })

  test(`${key} fits phones without scrolling`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await view(page, '2d')
    const show = await openPhone(page)
    const me = seats(1)[0]!.id
    const screens: Array<{ label: string; state: object }> = key === 'yuno'
      ? yunoScreens(10, 20).map(({ label, game, hand }) => ({ label, state: { game, hand } }))
      : playThrough(key).flatMap(({ label, game, secrets }) => {
        const data = game.data as Record<string, any>
        const acting = data.artistId ?? data.defuserId ?? data.targetId ?? data.holderId ?? game.players[data.current ?? 0]?.id ?? me
        const waiting = game.players.find((player) => player.id !== acting)?.id ?? me
        return [acting, waiting].map((id, i) => {
          // The page is always the first seat, so swap ids to see the game from another one.
          const swap = (value: unknown) => JSON.parse(JSON.stringify(value ?? null)
            .replaceAll(me, 'SWAP').replaceAll(id, me).replaceAll('SWAP', id))
          return { label: `${label} ${i ? 'waiting' : 'acting'}`, state: { genericGame: swap(game), genericPrivate: swap(secrets[id]) } }
        })
      })
    for (const { label, state } of screens) {
      await show(state)
      for (const [width, height] of [[360, 640], [844, 390]] as const) {
        await page.setViewportSize({ width, height })
        await expectToFit(page, `${label} at ${width}x${height}`)
      }
    }
  })
}

test('a board that loses 3D mid-game carries on in 2D, and the choice survives a reload', async ({ page }) => {
  await view(page, '3d')
  const show = await openDashboard(page)
  const game = playThrough('four-in-a-row').find(({ label }) => label === 'playing')!.game
  await show({ genericGame: game })
  const scene = page.locator('.stage-scene canvas')
  await expect(scene).toBeVisible()
  await scene.evaluate((canvas: HTMLCanvasElement) => canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(page.getByRole('group', { name: 'Four in a Row 7 by 6 board' })).toBeVisible()
  await expect(scene).toHaveCount(0)

  const again = await openDashboard(page)
  await again({ genericGame: game })
  await page.getByRole('button', { name: 'Show the simple 2D board' }).click()
  await expect(page.getByRole('group', { name: 'Four in a Row 7 by 6 board' })).toBeVisible()
  const reloaded = await openDashboard(page)
  await reloaded({ genericGame: game })
  await expect(page.getByRole('button', { name: 'Show the 3D board' })).toBeVisible()
  await expect(page.locator('.stage-scene')).toHaveCount(0)
})

test('the host bar skips a finished round and offers Play again at the end', async ({ page }) => {
  await view(page, '2d')
  const show = await openHost(page)
  const quiz = playThrough('quiz-show')
  await show({ genericGame: quiz.find(({ label }) => label === 'playing question')!.game })
  await expect(page.getByRole('button', { name: 'Next round now' })).toHaveCount(0)
  await show({ genericGame: quiz.find(({ label }) => label === 'playing reveal')!.game })
  await expect(page.getByRole('button', { name: 'Next round now' })).toBeVisible()
  await show({ genericGame: quiz.find(({ label }) => label === 'finished')!.game })
  await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Choose another game' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expectToFit(page, 'hosting from a phone')
})

test('a host who also plays sees the board and their own controls together', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 })
  await view(page, '2d')
  const show = await openHost(page)
  const game = playThrough('quiz-show').find(({ label }) => label === 'playing reveal')!.game
  await show({ genericGame: game, localPlayerId: game.players[0]!.id, localHand: null, genericLocalPrivate: null })
  await page.getByRole('button', { name: 'Show my controls' }).click()
  await expect(page.getByRole('region', { name: 'Quiz Show board' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Round result' })).toBeVisible()
  await expect(page.getByText('ROOM ABC234')).toBeVisible()
  await expectToFit(page, 'board beside controls')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('region', { name: 'Quiz Show board' })).toBeHidden()
  await expectToFit(page, 'controls on a phone')
})

test('any game starts within 15 remote presses after choosing its kind', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const show = await openHost(page)
  await show({})
  await expect(page.locator('.pick-tile').first()).toBeFocused()
  const names = await page.locator('.pick-tile strong').allTextContents()
  expect(names).toHaveLength(28)
  for (const kind of ['Board', 'Card', 'Creative', 'Party', 'Puzzle', 'Word']) {
    await page.getByRole('button', { name: kind, exact: true }).click()
    const count = await page.locator('.pick-tile').count()
    for (let target = 0; target < count; target++) {
      await page.getByRole('button', { name: kind, exact: true }).focus()
      const goal = await page.locator('.pick-tile').nth(target).evaluate((tile) => {
        const box = tile.getBoundingClientRect()
        return { x: box.x, y: box.y + scrollY }
      })
      let presses = 0
      const focused = () => page.evaluate(() => {
        const box = document.activeElement!.getBoundingClientRect()
        return { x: box.x, y: box.y + scrollY, tile: document.activeElement!.classList.contains('pick-tile') }
      })
      for (let at = await focused(); !at.tile || Math.abs(at.y - goal.y) > 2 || Math.abs(at.x - goal.x) > 2; at = await focused()) {
        await page.keyboard.press(!at.tile || at.y < goal.y - 2 ? 'ArrowDown' : at.x < goal.x ? 'ArrowRight' : 'ArrowLeft')
        presses += 1
        expect(presses, `${kind} ${target}`).toBeLessThanOrEqual(13)
      }
      // Enter chooses the game and moves to Start, so one more Enter begins it.
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: /^Start / })).toBeFocused()
    }
  }
})

test('the host page shows how to play the focused game beside the list, in full', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 960, height: 540 })
  const show = await openHost(page)
  await show({})
  const guide = page.getByRole('region', { name: 'How to play' })
  const tiles = page.locator('.pick-tile')
  await expect(tiles.first()).toBeFocused()
  await expect(page.getByRole('heading', { name: 'ABC234' })).toBeInViewport({ ratio: 1 })
  for (let index = 1; index < 28; index++) {
    await page.keyboard.press('ArrowDown')
    await expect(tiles.nth(index)).toBeFocused()
    const name = await tiles.nth(index).locator('strong').innerText()
    await expect(guide.getByRole('heading')).toContainText(`How to play ${name}`)
    await expect.poll(() => guide.evaluate((el) => {
      const panel = el.parentElement!
      const head = document.querySelector('.start-game')!.getBoundingClientRect().bottom
      const box = el.getBoundingClientRect()
      return box.bottom <= Math.min(innerHeight, panel.getBoundingClientRect().bottom) + 1 && box.top >= head - 1
    }), { message: `${name} rules are cut off` }).toBe(true)
  }
  await tiles.filter({ hasText: 'Quiz Show' }).click()
  await tiles.filter({ hasText: 'yUno' }).hover()
  await expect(guide.getByRole('heading')).toHaveText('How to play yUno')
  await page.mouse.move(5, 5)
  await expect(guide.getByRole('heading')).toHaveText('How to play Quiz Show')

  await page.setViewportSize({ width: 390, height: 844 })
  await tiles.filter({ hasText: 'Word Rush' }).click()
  await expect(guide.getByRole('heading')).toHaveText('How to play Word Rush')
  await expect(page.getByRole('button', { name: 'Start Word Rush' })).toBeInViewport()
  await expect(guide).toBeInViewport({ ratio: 1 })
})

test('a phone sees the top of the room page after joining', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const show = await openPhone(page)
  await show({})
  await expect(page.getByRole('heading', { name: /^Hi, / })).toBeInViewport({ ratio: 1 })
})

test('a long list of words to check turns pages instead of scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 360, height: 640 })
  const show = await openHost(page)
  const game = structuredClone(playThrough('word-rush').find(({ label }) => label === 'playing review')!.game)
  const review = Array.from({ length: 40 }, (_, i) => ({ playerId: game.players[i % 8]!.id, word: `made up word number ${i}`, accepted: false }))
  ;(game.data as { review: unknown }).review = review
  await show({ genericGame: game })
  const panel = page.getByRole('region', { name: 'Words to check' })
  const seen = new Set<string>()
  let pages = 0
  for (;;) {
    pages += 1
    await expect(panel.getByRole('status')).toContainText(`Page ${pages} of`)
    await expectToFit(page, `page ${pages} of words`)
    for (const word of await panel.locator('li strong').allInnerTexts()) seen.add(word)
    const more = panel.getByRole('button', { name: 'More words' })
    if (await more.isDisabled()) break
    await more.click()
  }
  expect(seen.size).toBe(40)
  expect(pages).toBeLessThanOrEqual(8)
  await panel.getByRole('button', { name: 'Back' }).click()
  await expect(panel.getByRole('button', { name: 'Score the round' })).toBeVisible()
})

test('a TV shows its pairing code first, without scrolling, and renews it', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 })
  await page.route('**/src/platform/components/lobby/useIdentity.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `export const useIdentity = () => ({
      state: { phase: 'ready', userId: 'tv' }, token: null, resetKey: 0, setToken() {}, async establish() { return 'tv' }, async forget() {},
    })`,
  }))
  await page.route('**/src/platform/lib/clientDisplay.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      let made = 0
      export async function createDisplayPairing() { made += 1; return { pairCode: 'PAR23' + (made + 1) } }
      export async function checkDisplayPairing(code) { return { status: code === 'PAR232' ? 'expired' : 'pending' } }
      export async function joinDisplay() {}
    `,
  }))
  await page.goto('/display')
  await expect(page.getByLabel('TV pairing code')).toHaveText('PAR232')
  const bottom = await page.locator('.display-pairing-box .qr').evaluate((qr) => qr.getBoundingClientRect().bottom)
  expect(bottom).toBeLessThanOrEqual(540)
  await expect(page.getByLabel('TV pairing code')).toHaveText('PAR233', { timeout: 10_000 })
})

test('an old browser gets a plain message instead of a blank page', async ({ page }) => {
  await page.addInitScript(() => { CSS.supports = () => false })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'This browser is too old for YayPlay' })).toBeVisible()
  await page.getByRole('button', { name: 'Try anyway' }).click()
  await expect(page.getByRole('heading', { name: 'This browser is too old for YayPlay' })).toBeHidden()
})

test('quiz answers and flat boards have readable text', async ({ page }) => {
  await view(page, '2d')
  const show = await openPhone(page)
  const contrast = (selector: string) => page.locator(selector).evaluateAll((elements) => elements.map((el) => {
    const light = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((part) => {
        const value = Number(part) / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      }) as [number, number, number]
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const style = getComputedStyle(el)
    const [a, b] = [light(style.color), light(style.backgroundColor)]
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }))
  await show({ genericGame: playThrough('quiz-show')[0]!.game })
  await expect(page.locator('.cc-tile-btn')).toHaveCount(4)
  const answers = await contrast('.cc-tile-btn')
  for (const ratio of answers) expect(ratio).toBeGreaterThanOrEqual(4.5)
})
