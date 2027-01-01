import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'

const BASE_URL = 'http://127.0.0.1:4178'

async function createRoom(host: Page, markRoomCreated: () => void) {
  await host.goto('/host')
  const create = host.getByRole('button', { name: 'Create room' })
  await expect(create).toBeEnabled({ timeout: 30000 })
  await create.click()
  const code = host.locator('.room-code')
  await expect(code).toBeVisible({ timeout: 30000 })
  markRoomCreated()
  return code.innerText()
}

async function joinPlayer(page: Page, code: string, name: string) {
  await page.goto(`/join/${code}`)
  await page.getByLabel('Player name').fill(name)
  await expect(page.getByRole('button', { name: 'Join room', exact: true }))
    .toBeEnabled({ timeout: 30000 })
  await page.getByRole('button', { name: 'Join room', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` }))
    .toBeVisible({ timeout: 30000 })
  await expect(page.getByText('Connected to the room')).toBeVisible({ timeout: 30000 })
}

async function startYuno(host: Page, players: Page[]) {
  await host.getByRole('button', { name: /^yUno/ }).click()
  const start = host.getByRole('button', { name: 'Start yUno' })
  await expect(start).toBeEnabled({ timeout: 30000 })
  await start.click()
  for (const player of players) {
    await expect(player.locator('.phone-live-shell')).toBeVisible({ timeout: 30000 })
    const openingColor = player.getByRole('heading', { name: 'Choose the opening color' })
    const draw = player.getByRole('button', { name: 'Draw card' })
    await expect(openingColor.or(draw)).toBeVisible({ timeout: 30000 })
    if (await openingColor.isVisible()) {
      await player.getByRole('button', { name: '● Red' }).click()
    }
    await expect(player.locator('.phone-game-hand-col .hand-card').first())
      .toBeVisible({ timeout: 30000 })
  }
}

async function cardLabels(page: Page) {
  return page.locator('.phone-game-hand-col .hand-card')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label')))
}

async function endRoomInApp(hostContext: BrowserContext, getHost: () => Page) {
  let host = getHost()
  if (host.isClosed()) {
    host = await hostContext.newPage()
    await host.goto('/host')
  }

  const end = host.getByRole('button', { name: 'End room', exact: true }).first()
  if (await end.count() === 0) {
    const resume = host.getByRole('button', { name: 'Go back to room', exact: true })
    if (await resume.isVisible()) await resume.click()
  }
  await expect(end).toBeVisible({ timeout: 30000 })
  await end.click()
  const dialog = host.getByRole('dialog', { name: 'End this room?' })
  await dialog.getByRole('button', { name: 'End room', exact: true }).click()
  await expect(host.getByRole('button', { name: 'Create room' })).toBeVisible({ timeout: 30000 })
}

async function withRoomCleanup(
  contexts: BrowserContext[],
  hostContext: BrowserContext,
  getHost: () => Page,
  scenario: (markRoomCreated: () => void) => Promise<void>,
) {
  let roomCreated = false
  const failures: unknown[] = []
  try {
    await scenario(() => { roomCreated = true })
  } catch (error) {
    failures.push(error)
  } finally {
    if (roomCreated) {
      try {
        await endRoomInApp(hostContext, getHost)
      } catch (error) {
        failures.push(error)
      }
    }
    const closed = await Promise.allSettled(contexts.map((context) => context.close()))
    for (const result of closed) if (result.status === 'rejected') failures.push(result.reason)
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length > 1) throw new AggregateError(failures, 'Hosted return failed, including cleanup.')
}

test('same-browser and approved different-browser return preserve the hand, host recovery and a single seat', async ({ browser }) => {
  test.setTimeout(300000)
  const hostContext = await browser.newContext({ baseURL: BASE_URL })
  const oldContext = await browser.newContext({ baseURL: BASE_URL })
  const otherContext = await browser.newContext({ baseURL: BASE_URL })
  const returningContext = await browser.newContext({ baseURL: BASE_URL })
  let host = await hostContext.newPage()
  let oldPlayer = await oldContext.newPage()
  const otherPlayer = await otherContext.newPage()

  await withRoomCleanup(
    [hostContext, oldContext, otherContext, returningContext], hostContext, () => host,
    async (markRoomCreated) => {
      const code = await createRoom(host, markRoomCreated)
      await joinPlayer(oldPlayer, code, 'Hosted Return One')
      await joinPlayer(otherPlayer, code, 'Hosted Return Two')
      const checkpointSaved = host.waitForResponse((response) =>
        new URL(response.url()).pathname.endsWith('/rpc/yay_save_checkpoint_v6'), { timeout: 30000 })
      await startYuno(host, [oldPlayer, otherPlayer])
      const checkpoint = await checkpointSaved
      expect(checkpoint.status()).toBe(200)
      const handBefore = await cardLabels(oldPlayer)
      expect(handBefore.length).toBeGreaterThan(0)
      await oldPlayer.close()
      oldPlayer = await oldContext.newPage()
      await oldPlayer.goto(`/join/${code}`)
      await expect(oldPlayer.getByRole('status', { name: 'Connected', exact: true }))
        .toBeVisible({ timeout: 45000 })
      await expect(oldPlayer.locator('.phone-compact-bar').getByText('Hosted Return One', { exact: true }))
        .toBeVisible()
      await expect(oldPlayer.locator('.phone-game-hand-col .hand-card').first())
        .toBeVisible({ timeout: 45000 })
      expect(await cardLabels(oldPlayer)).toEqual(handBefore)

      await host.close()
      host = await hostContext.newPage()
      await host.goto('/host')
      await expect(host.getByRole('heading', { name: `Room ${code} is saved` }))
        .toBeVisible({ timeout: 30000 })
      await host.getByRole('button', { name: 'Go back to room', exact: true }).click()
      await expect(host.locator('.game-roster .game-player')).toHaveCount(2, { timeout: 45000 })
      await expect(host.getByRole('button', { name: 'How to play yUno' })).toBeVisible()
      await expect(oldPlayer.getByRole('status', { name: 'Connected', exact: true }))
        .toBeVisible({ timeout: 45000 })
      expect(await cardLabels(oldPlayer)).toEqual(handBefore)
      await oldPlayer.close()

      const returningPlayer = await returningContext.newPage()
      await returningPlayer.goto(`/join/${code}`)
      await returningPlayer.getByRole('button', { name: 'I was already playing', exact: true }).click()
      const savedName = returningPlayer.getByRole('button', { name: 'Hosted Return One', exact: true })
      await expect(async () => {
        const refresh = returningPlayer.getByRole('button', { name: 'Try again', exact: true })
        if (await refresh.isVisible()) await refresh.click()
        await expect(savedName).toBeVisible()
      }).toPass({ timeout: 60000, intervals: [2500] })
      await savedName.click()
      await expect(returningPlayer.getByRole('heading', { name: 'Hosted Return One, is this your place?' }))
        .toBeVisible()
      await returningPlayer.getByRole('button', { name: 'Ask the host to let you back in' }).click()
      await expect(returningPlayer.getByRole('heading', { name: 'Waiting for the host' })).toBeVisible()
      await expect(host.getByRole('button', { name: 'Let them back in' })).toBeVisible({ timeout: 60000 })
      await host.getByRole('button', { name: 'Let them back in' }).click()

      await expect(returningPlayer.getByRole('status', { name: 'Connected', exact: true }))
        .toBeVisible({ timeout: 60000 })
      await expect(returningPlayer.locator('.phone-compact-bar').getByText('Hosted Return One', { exact: true }))
        .toBeVisible()
      await expect(returningPlayer.locator('.phone-live-shell')).toBeVisible({ timeout: 60000 })
      await expect(returningPlayer.locator('.phone-game-hand-col .hand-card').first())
        .toBeVisible({ timeout: 60000 })
      expect(await cardLabels(returningPlayer)).toEqual(handBefore)
      await expect(host.locator('.game-roster .game-player')).toHaveCount(2)
      await expect(host.locator('.game-roster .game-player').filter({ hasText: 'Hosted Return One' }))
        .toHaveCount(1)

      const oldIdentity = await oldContext.newPage()
      await oldIdentity.goto(`/join/${code}`)
      await expect(oldIdentity.getByRole('heading', { name: 'Your place moved to another phone' }))
        .toBeVisible({ timeout: 60000 })
      await expect(oldIdentity.locator('.phone-live-shell')).toHaveCount(0)
      await expect(host.locator('.game-roster .game-player')).toHaveCount(2)
      await expect(host.locator('.game-roster .game-player').filter({ hasText: 'Hosted Return One' }))
        .toHaveCount(1)
    },
  )
})
