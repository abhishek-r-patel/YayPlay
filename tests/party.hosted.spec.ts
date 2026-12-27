import { expect, test } from '@playwright/test'

async function waitForTurnChange(phone: import('@playwright/test').Page) {
  try {
    await expect(phone.locator('.turn-banner')).toHaveText(/^Waiting for Test (One|Two)$/, { timeout: 10000 })
  } catch (error) {
    const retry = phone.getByRole('button', { name: 'Retry the same action' })
    if (await retry.isVisible()) await retry.click()
    await phone.getByRole('button', { name: 'Sync room' }).click()
    try {
      await expect(phone.locator('.turn-banner')).toHaveText(/^Waiting for Test (One|Two)$/, { timeout: 10000 })
    } catch {
      throw new Error('The action did not settle after retry and room sync.', { cause: error })
    }
  }
}

test('host, two phones and a spectator play through a winner', async ({ browser }) => {
  test.setTimeout(300000)
  const hostContext = await browser.newContext()
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const spectatorContext = await browser.newContext()
  const host = await hostContext.newPage()
  const first = await firstContext.newPage()
  const second = await secondContext.newPage()
  const spectator = await spectatorContext.newPage()
  let roomCreated = false
  try {
    await host.goto('/host')
    await expect(host.getByRole('button', { name: 'Create room' })).toBeEnabled({ timeout: 30000 })
    await host.getByRole('button', { name: 'Create room' }).click()
    const roomCode = host.locator('.room-code')
    await expect(roomCode).toBeVisible({ timeout: 30000 })
    roomCreated = true
    const code = await roomCode.innerText()
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/)

    for (const [page, name, role] of [
      [first, 'Test One', 'player'],
      [second, 'Test Two', 'player'],
      [spectator, 'Test Watcher', 'spectator'],
    ] as const) {
      await page.goto(`/join/${code}`)
      await page.getByLabel('Player name').fill(name)
      await page.getByRole('radio', { name: role === 'player' ? 'Player' : 'Spectator', exact: true }).locator('..').click()
      await expect(page.getByRole('button', { name: 'Join room' })).toBeEnabled({ timeout: 30000 })
      await page.getByRole('button', { name: 'Join room' }).click()
      await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('Connected to the room')).toBeVisible({ timeout: 30000 })
    }

    await expect(host.getByText('Test One', { exact: true })).toBeVisible({ timeout: 30000 })
    await expect(host.getByText('Test Two', { exact: true })).toBeVisible({ timeout: 30000 })
    await host.getByRole('button', { name: 'Select game' }).click()
    await expect(host.getByRole('button', { name: 'Start Yuno' })).toBeEnabled({ timeout: 30000 })
    await host.getByRole('button', { name: 'Start Yuno' }).click()
    await expect(first.getByRole('button', { name: 'Draw card' })).toBeVisible({ timeout: 30000 })
    await expect(second.getByRole('button', { name: 'Draw card' })).toBeVisible({ timeout: 30000 })
    await expect(spectator.getByText(/Watching ·/)).toBeVisible({ timeout: 30000 })
    const firstTurn = await first.getByRole('button', { name: 'Draw card' }).isEnabled()
    const actor = firstTurn ? first : second
    const next = firstTurn ? second : first
    await expect(actor.getByRole('button', { name: 'Draw card' })).toBeEnabled({ timeout: 30000 })
    await actor.getByRole('button', { name: 'Draw card' }).click()
    const openingKeep = actor.getByRole('button', { name: 'Keep it' })
    await expect.poll(async () =>
      await openingKeep.isVisible() || await next.getByRole('button', { name: 'Draw card' }).isEnabled(),
    { timeout: 10000 }).toBe(true)
    if (await openingKeep.isVisible()) await openingKeep.click()
    await waitForTurnChange(actor)
    await expect(next.getByRole('button', { name: 'Draw card' })).toBeEnabled({ timeout: 30000 })
    await actor.reload()
    await expect(actor.getByText('Connected to the room')).toBeVisible({ timeout: 30000 })
    await expect(actor.getByRole('region', { name: 'Your cards' })).toBeVisible({ timeout: 30000 })

    const podium = host.locator('.podium')
    let actions = 0
    let staleRetries = 0
    const deadline = Date.now() + 210000
    while (!await podium.isVisible() && actions < 400 && Date.now() < deadline) {
      let acted = false
      for (const phone of [first, second]) {
        const acceptFour = phone.getByRole('button', { name: 'Accept four' })
        if (await acceptFour.isVisible() && await acceptFour.isEnabled()) {
          await acceptFour.click()
          actions++
          acted = true
          break
        }
        const call = phone.getByRole('button', { name: 'Call last card!' })
        if (await call.isVisible() && await call.isEnabled()) {
          await call.click()
          actions++
          acted = true
          break
        }
        const draw = phone.getByRole('button', { name: 'Draw card' })
        if (!await draw.isVisible() || !await draw.isEnabled()) continue
        const cards = phone.locator('.hand-card')
        const before = await cards.count()
        const playable = phone.locator('.hand-card:not([disabled])')
        if (await playable.count() === 0) {
          await draw.click()
          const keep = phone.getByRole('button', { name: 'Keep it' })
          await expect.poll(async () =>
            await keep.isVisible() || await phone.locator('.turn-banner').isVisible(),
          { timeout: 10000 }).toBe(true)
          if (await keep.isVisible()) {
            await keep.click()
            actions++
          }
          await waitForTurnChange(phone)
        } else {
          const card = playable.first()
          const isWild = (await card.getAttribute('aria-label'))?.startsWith('Wild') ?? false
          const previousStaleAlerts = await phone.getByRole('alert').filter({ hasText: 'The game state changed' }).count()
          await card.click()
          if (isWild) await phone.getByRole('dialog').getByRole('button', { name: '● Red' }).click()
          try {
            await expect.poll(async () => {
              if (await podium.isVisible()) return true
              return await phone.getByRole('region', { name: 'Your cards' }).isVisible() && await cards.count() === before - 1
            }, { timeout: 10000 }).toBe(true)
          } catch (error) {
            const alerts = phone.getByRole('alert')
            const rateLimited = await alerts.filter({ hasText: 'Too many actions' }).count()
            const staleState = await alerts.filter({ hasText: 'The game state changed' }).count()
            if (staleState > 0 && previousStaleAlerts === 0 && rateLimited === 0 && staleRetries < 4) {
              staleRetries++
              actions++
              await expect(phone.locator('.turn-banner')).not.toHaveText('Waiting for confirmation…', { timeout: 10000 })
              acted = true
              break
            }
            throw new Error(`Card action was not confirmed (rate limited: ${rateLimited > 0}, stale state: ${staleState > 0}).`, { cause: error })
          }
          if (before === 2) {
            await expect(call).toBeEnabled({ timeout: 4000 })
            await call.click()
          }
        }
        actions++
        acted = true
        break
      }
      if (!acted) await host.waitForTimeout(100)
    }
    await expect(podium).toBeVisible({ timeout: 10000 })
    if (staleRetries) console.log(`Recovered from ${staleRetries} stale action rejection(s).`)
    await expect(first.getByRole('status').filter({ hasText: /wins!/ })).toBeVisible({ timeout: 10000 })
    await expect(second.getByRole('status').filter({ hasText: /wins!/ })).toBeVisible({ timeout: 10000 })
    await expect(spectator.getByRole('status').filter({ hasText: /wins!/ })).toBeVisible({ timeout: 10000 })
    await host.getByRole('button', { name: 'Back to lobby' }).click()
    await expect(host.getByRole('button', { name: 'Start Yuno' })).toBeEnabled({ timeout: 30000 })
    await expect(first.getByText('Waiting for the host to start a game…')).toBeVisible({ timeout: 30000 })
    await expect(second.getByText('Waiting for the host to start a game…')).toBeVisible({ timeout: 30000 })
    await expect(spectator.getByText('Waiting for the host to start a game…')).toBeVisible({ timeout: 30000 })
  } finally {
    if (roomCreated) {
      host.once('dialog', (dialog) => void dialog.accept())
      await host.getByRole('button', { name: 'End room' }).click()
      await expect(host.getByRole('button', { name: 'Create room' })).toBeVisible()
    }
    await Promise.all([hostContext.close(), firstContext.close(), secondContext.close(), spectatorContext.close()])
  }
})
