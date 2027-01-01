import { expect, test } from '@playwright/test'

async function refresh(phone: import('@playwright/test').Page) {
  await phone.getByRole('button', { name: 'Menu' }).click()
  await phone.getByRole('button', { name: 'Refresh' }).click()
}

async function waitForTurnChange(phone: import('@playwright/test').Page) {
  try {
    await expect(phone.locator('.turn-banner')).toHaveText(/^Waiting for Test (One|Two)$/, { timeout: 10000 })
  } catch (error) {
    const retry = phone.getByRole('button', { name: 'Retry the same action' })
    if (await retry.isVisible()) await retry.click()
    await refresh(phone)
    try {
      await expect(phone.locator('.turn-banner')).toHaveText(/^Waiting for Test (One|Two)$/, { timeout: 10000 })
    } catch {
      throw error
    }
  }
}

async function waitForDrawDecision(phone: import('@playwright/test').Page, other: import('@playwright/test').Page) {
  const keep = phone.getByRole('button', { name: 'Keep it' })
  try {
    await expect.poll(async () =>
      await keep.isVisible() || await other.getByRole('button', { name: 'Draw card' }).isEnabled(),
    { timeout: 10000 }).toBe(true)
  } catch (error) {
    const retry = phone.getByRole('button', { name: 'Retry the same action' })
    if (await retry.isVisible()) await retry.click()
    await refresh(phone)
    try {
      await expect.poll(async () =>
        await keep.isVisible() || await other.getByRole('button', { name: 'Draw card' }).isEnabled(),
      { timeout: 10000 }).toBe(true)
    } catch {
      await phone.reload()
      await expect(phone.getByRole('status', { name: 'Connected', exact: true })).toBeVisible({ timeout: 30000 })
      const drawAgain = phone.getByRole('button', { name: 'Draw card' })
      if (await drawAgain.isEnabled()) await drawAgain.click()
      await expect.poll(async () =>
        await keep.isVisible() || await other.getByRole('button', { name: 'Draw card' }).isEnabled(),
      { timeout: 20000 }).toBe(true)
    }
  }
  return keep
}

test('host, two phones and a spectator play through a winner', async ({ browser }) => {
  test.setTimeout(600000)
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
      await page.getByRole('radio', { name: role === 'player' ? 'Player' : 'Just watch', exact: true }).locator('..').click()
      await expect(page.getByRole('button', { name: 'Join room' })).toBeEnabled({ timeout: 30000 })
      await page.getByRole('button', { name: 'Join room' }).click()
      await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible({ timeout: 30000 })
      await expect(page.getByText('Connected to the room')).toBeVisible({ timeout: 30000 })
    }

    await expect(host.getByText('Test One', { exact: true })).toBeVisible({ timeout: 30000 })
    await expect(host.getByText('Test Two', { exact: true })).toBeVisible({ timeout: 30000 })
    await host.getByRole('button', { name: /^yUno/ }).click()
    await expect(host.getByRole('button', { name: 'Start yUno' })).toBeEnabled({ timeout: 30000 })
    await host.getByRole('button', { name: 'Start yUno' }).click()
    // A wild opening card makes the first player choose a colour before anyone can play.
    for (const phone of [first, second]) {
      const chooseColor = phone.getByRole('heading', { name: 'Choose the opening color' })
      await expect(chooseColor.or(phone.getByRole('button', { name: 'Draw card' }))).toBeVisible({ timeout: 30000 })
      if (await chooseColor.isVisible()) await phone.getByRole('button', { name: '● Red' }).click()
    }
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
    await expect(actor.getByRole('status', { name: 'Connected', exact: true })).toBeVisible({ timeout: 30000 })
    await expect(actor.getByRole('region', { name: 'Your cards' })).toBeVisible({ timeout: 30000 })

    const podium = host.locator('.podium')
    let actions = 0
    let staleRetries = 0
    const deadline = Date.now() + 510000
    let roundActions = 0
    while (!await podium.isVisible() && roundActions < 1000 && Date.now() < deadline) {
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
            const other = phone === first ? second : first
            const keep = await waitForDrawDecision(phone, other)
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
      if (acted) await host.waitForTimeout(600)
      else await host.waitForTimeout(100)
      roundActions++
    }
    await expect(podium).toBeVisible({ timeout: 10000 })
    if (staleRetries) console.log(`Recovered from ${staleRetries} stale action rejection(s).`)
    const outcome = host.getByRole('heading', { name: /wins the round|reaches 500/ })
    await expect(outcome).toBeVisible()
    for (const page of [first, second, spectator]) {
      await expect(page.getByRole('status').filter({ hasText: /round complete|you won|wins!/i })).toBeVisible({ timeout: 10000 })
    }
  } finally {
    if (roomCreated) {
      await host.getByRole('button', { name: 'End room' }).click()
      await host.getByRole('dialog', { name: 'End this room?' }).getByRole('button', { name: 'End room' }).click()
      await expect(host.getByRole('button', { name: 'Create room' })).toBeVisible()
    }
    await Promise.allSettled([hostContext.close(), firstContext.close(), secondContext.close(), spectatorContext.close()])
  }
})
