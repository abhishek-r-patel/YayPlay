import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'

type TestCamera = { stream: MediaStream; calls: number; resolve: (() => void) | null }

declare global {
  interface Window { testCamera: TestCamera }
}

async function installFakeCamera(page: Page, value: string, delayed = false) {
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, {
    value, size: 400, marginSize: 4, xmlns: 'http://www.w3.org/2000/svg',
  }))
  await page.evaluate(async ({ image, delay }) => {
    const qr = new Image()
    qr.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`
    await qr.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 400
    canvas.height = 400
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Fake camera canvas is unavailable.')
    context.drawImage(qr, 0, 0)
    const state: TestCamera = { stream: canvas.captureStream(10), calls: 0, resolve: null }
    window.testCamera = state
    window.setInterval(() => context.drawImage(qr, 0, 0), 100)
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () => {
        state.calls += 1
        if (!delay) return Promise.resolve(state.stream)
        return new Promise<MediaStream>((resolve) => { state.resolve = () => resolve(state.stream) })
      },
    })
  }, { image: svg, delay: delayed })
}

async function mountYunoHand(page: Page, spectator = false) {
  await page.goto('/')
  await page.evaluate(async (watching) => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/games/yuno/PhoneView.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { default: PhoneView } = await import(viewPath)
    const container = document.createElement('main')
    const result = document.createElement('output')
    result.hidden = true
    document.body.replaceChildren(container, result)
    const cards = [
      { id: 'one', color: 'red', kind: 'number', value: 1 },
      { id: 'two', color: 'blue', kind: 'number', value: 2 },
      { id: 'three', color: 'green', kind: 'number', value: 3 },
      { id: 'four', color: 'yellow', kind: 'number', value: 4 },
      { id: 'wild', color: null, kind: 'wild' },
      { id: 'last', color: 'red', kind: 'draw2' },
    ]
    const game = {
      gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'turn', current: 0, direction: 1, activeColor: 'red',
      players: [{ id: 'player', name: 'Alex', color: '#b71c1c', connected: true }],
      eligiblePlayerIds: ['player'], dqPlayerIds: [],
      scores: { player: 0 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
      lastCardPlayerId: null,
    }
    const root = createRoot(container)
    const renderHand = (currentCards: typeof cards) => {
      const hand = { gameId: 'game', version: 1, cards: currentCards, playableCardIds: currentCards.map((card) => card.id) }
      root.render(React.createElement(PhoneView, {
        game, hand, playerId: watching ? 'spectator' : 'player', connected: true, pending: false,
        onAction: (action: unknown) => { result.textContent = JSON.stringify(action) },
      }))
    }
    renderHand(cards)
    Reflect.set(window, 'replaceTestHand', () => renderHand([
      { id: 'replacement', color: 'green', kind: 'number', value: 7 }, ...cards.slice(1),
    ]))
  }, spectator)
}

test('local fonts load and app pages have no em dashes', async ({ page }) => {
  await page.goto('/')
  const fonts = await page.evaluate(async () => ({
    heading: (await document.fonts.load('700 16px Fredoka')).length,
    body: (await document.fonts.load('400 16px Nunito')).length,
    code: (await document.fonts.load('700 16px "Chakra Petch"')).length,
  }))
  expect(fonts.heading).toBeGreaterThan(0)
  expect(fonts.body).toBeGreaterThan(0)
  expect(fonts.code).toBeGreaterThan(0)
  await expect(page.locator('.site-header .brand')).toHaveCSS('font-family', /Fredoka/)
  await expect(page.locator('.launcher-choice').filter({ hasText: 'Start a game night' })).toHaveCSS('font-family', /Nunito/)
  await expect(page.locator('.game-tile h4').first()).toHaveCSS('font-family', /Fredoka/)
  for (const path of ['/', '/host', '/join']) {
    await page.goto(path)
    expect(await page.title()).not.toContain('—')
    expect(await page.locator('body').innerText()).not.toContain('—')
  }
})

test('home shows the merged catalogue and an honest Hall of Fame preview', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.game-tile')).toHaveCount(28)
  await expect(page.locator('.badge').filter({ hasText: 'PLAYABLE NOW' })).toHaveCount(28)
  await expect(page.locator('.badge').filter({ hasText: 'COMING SOON' })).toHaveCount(0)
  const yuno = page.locator('.game-tile').filter({ has: page.getByRole('heading', { name: 'yUno', exact: true }) })
  await expect(yuno).toHaveCount(1)
  await expect(yuno).toContainText('PLAYABLE NOW')
  await expect(page.locator('.game-tile').filter({ hasText: 'Colour Clash' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Coming soon/ })).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Games' }).click()
  await expect(page).toHaveURL(/#games$/)
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Hall of Fame' }).click()
  await expect(page).toHaveURL(/\/leaderboard$/)
  await expect(page.getByRole('heading', { name: 'Hall of Fame' })).toBeVisible()
  await expect(page.getByText(/Saved results are (coming soon|not connected in this preview)\. Opted-in games will appear here\./)).toBeVisible()
  await expect(page.locator('.leaderboard-row')).toHaveCount(0)
})

test('game artwork falls back when missing and non-clickable cards have no hover lift or border change', async ({ page }) => {
  // No coming-soon cards exist now, so their greyed-out styling is not exercised here.
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.route('**/game-art/shape-and-guess.webp', (route) => route.fulfill({ status: 404 }))
  await page.route('**/game-art/yuno.jpg', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="450"><rect width="1200" height="450" fill="#00a492"/></svg>',
  }))
  await page.goto('/')
  const yuno = page.locator('.game-tile-featured').filter({
    has: page.getByRole('heading', { name: 'yUno', exact: true }),
  })
  const customArtwork = yuno.locator('.game-artwork-image')
  await expect(customArtwork).toBeVisible()
  await expect.poll(() => customArtwork.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(1200)
  const missingArtwork = page.locator('.game-tile').filter({
    has: page.getByRole('heading', { name: 'Shape & Guess', exact: true }),
  })
  await missingArtwork.scrollIntoViewIfNeeded()
  await expect(missingArtwork.locator('.game-artwork-image')).toHaveAttribute('src', /\/game-art\/default-creative\.svg$/)

  await expect(yuno.locator('.game-artwork-image')).toHaveCSS('filter', 'none')
  await expect(yuno.locator('.game-icon')).toHaveCSS('filter', 'none')

  await yuno.scrollIntoViewIfNeeded()
  const beforeYuno = await yuno.evaluate((card) => ({
    transform: getComputedStyle(card).transform,
    borderColor: getComputedStyle(card).borderColor,
  }))
  await yuno.hover()
  await expect(yuno).toHaveCSS('transform', beforeYuno.transform)
  await expect(yuno).toHaveCSS('border-color', beforeYuno.borderColor)
})

test('game icons load and fall back to category or built-in icons', async ({ page }) => {
  await page.route('**/game-icons/battleships.png', (route) => route.fulfill({ status: 404 }))
  await page.route('**/game-icons/snap.png', (route) => route.fulfill({ status: 404 }))
  await page.route('**/game-icons/default-card.png', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')

  const yuno = page.locator('.game-tile').filter({ has: page.getByRole('heading', { name: 'yUno', exact: true }) })
  const customIcon = yuno.locator('.game-icon img')
  await expect(customIcon).toHaveAttribute('src', /\/game-icons\/yuno\.png$/)
  await expect.poll(() => customIcon.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(512)

  await page.getByRole('button', { name: 'Playable now (28)' }).click()
  const battleships = page.locator('.game-tile').filter({
    has: page.getByRole('heading', { name: 'Battleships', exact: true }),
  })
  const categoryIcon = battleships.locator('.game-icon img')
  await expect(categoryIcon).toHaveAttribute('src', /\/game-icons\/default-board\.png$/)
  await expect.poll(() => categoryIcon.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(512)

  const snap = page.locator('.game-tile').filter({ has: page.getByRole('heading', { name: 'Snap!', exact: true }) })
  await expect(snap.locator('.game-icon img')).toHaveCount(0)
  await expect(snap.locator('.game-icon svg')).toBeVisible()
})

test('core pages fit narrow phone widths without horizontal scrolling', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/host', '/join', '/leaderboard']) {
      await page.goto(path)
      const pageFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      expect(pageFits, `${path} should fit within ${width}px`).toBe(true)
    }
  }
})

test('phone errors can be dismissed without hiding other errors', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('yayplay.participant', '{'))
  await page.goto('/join')
  const notice = page.getByRole('alert').filter({ hasText: 'Your saved session is invalid' })
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Dismiss error' }).click()
  await expect(notice).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Supabase is not configured' })).toBeVisible()
  await page.reload()
  await expect(notice).toBeVisible()
})

test('join codes normalize pasted dashes and direct URLs', async ({ page }) => {
  const hostAssets: string[] = []
  page.on('request', (request) => {
    if (/HostView|TableScene|\/three(?:\.|\/)/i.test(new URL(request.url()).pathname)) hostAssets.push(request.url())
  })
  await page.goto('/join/abc-234')
  const code = page.getByLabel('Room code')
  await expect(code).toHaveValue('ABC234')
  await code.fill('ab-c2!34')
  await expect(code).toHaveValue('ABC234')
  await expect(page.getByRole('alert')).toContainText('Supabase is not configured')
  await expect(page.getByRole('button', { name: 'Join room' })).toBeDisabled()
  expect(hostAssets).toEqual([])
})

test('join form shows six code slots and supports keyboard role selection', async ({ page }) => {
  await page.goto('/join')
  const code = page.getByLabel('Room code')
  await expect(page.locator('.room-code-slots span')).toHaveCount(6)
  await expect(page.locator('.room-code-field')).toHaveCSS('justify-items', 'center')
  await expect(page.locator('.qr-scanner-link')).toHaveCSS('text-align', 'center')
  await expect(code).toHaveCSS('font-family', /Chakra Petch/)
  await code.fill('ABC234')
  await expect(code).toHaveValue('ABC234')
  await expect(page.locator('.room-code-end-caret')).toBeVisible()
  expect(await code.evaluate((input) => [input.scrollLeft, input.parentElement?.scrollLeft])).toEqual([0, 0])
  await code.press('Home')
  await expect(page.locator('.room-code-end-caret')).toHaveCount(0)
  await code.press('End')
  await code.press('Backspace')
  await code.press('5')
  await expect(code).toHaveValue('ABC235')

  const player = page.getByRole('radio', { name: 'Player', exact: true })
  const spectator = page.getByRole('radio', { name: 'Just watch', exact: true })
  await expect(player).toBeChecked()
  await player.focus()
  await player.press('ArrowRight')
  await expect(spectator).toBeChecked()
  await player.locator('..').click()
  await expect(player).toBeChecked()
})

test('phone join offers 49 avatars and updates the selected icon color', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/join')
  await expect(page.locator('.avatar-color-name').first()).toBeHidden()
  await page.getByRole('button', { name: 'Change' }).click()
  await expect(page.locator('.avatar-icon-choice')).toHaveCount(49)
  expect(await page.locator('.avatar-icon-options').evaluate((element) =>
    getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(4)
  const tile = await page.locator('.avatar-icon-choice').first().boundingBox()
  expect(tile?.width).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const fox = page.getByRole('radio', { name: 'Fox', exact: true })
  await fox.check()
  await expect(fox).toBeChecked()
  await page.getByRole('button', { name: 'Close avatar picker' }).click()
  await page.getByRole('radio', { name: 'Teal', exact: true }).check()
  await expect(page.locator('.avatar-preview-badge .player-avatar-svg-mask'))
    .toHaveAttribute('data-avatar-id', '09-fox')
  await page.setViewportSize({ width: 1200, height: 900 })
  await expect(page.locator('.avatar-color-name').first()).toBeVisible()
  await page.getByRole('button', { name: 'Change' }).click()
  expect(await page.locator('.avatar-icon-options').evaluate((element) =>
    getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(8)
})

test('yUno guide and place-code recovery work with the new return flow switched off', async ({ page }) => {
  await page.route('**/src/platform/lib/clientRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export * from '/src/platform/lib/clientRoom.ts?original'
      export const codelessReturnEnabled = () => false
    `,
  }))
  await page.goto('/join')
  await page.getByRole('button', { name: 'Get my place back' }).click()
  await expect(page.getByLabel('My place code')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Join as' })).toHaveCount(0)
  await expect(page.getByText('Anyone who gets this code may take the seat.', { exact: false })).toBeVisible()
  await page.goto('/host')
  await page.goto('/')
  await page.getByRole('button', { name: 'How to play yUno' }).click()
  await expect(page.getByRole('dialog', { name: 'How to play yUno' })).toBeVisible()
  await expect(page.getByText('After a correct challenge, the challenger takes the turn.', { exact: false })).not.toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('A correct challenge makes the player who played it draw four')
  await page.getByRole('button', { name: 'Close guide' }).click()
})

test('action icons preserve accessible labels and role selection cues', async ({ page }) => {
  await page.goto('/')
  const choices = page.locator('.launcher-choice')
  await expect(choices.filter({ hasText: 'Start a game night' }).locator('svg[aria-hidden="true"]')).toBeVisible()
  await expect(choices.filter({ hasText: 'Join a game' }).locator('svg[aria-hidden="true"]')).toBeVisible()
  await page.goto('/join')
  const player = page.getByRole('radio', { name: 'Player', exact: true })
  const spectator = page.getByRole('radio', { name: 'Just watch', exact: true })
  await expect(player.locator('..').locator('svg.role-check[aria-hidden="true"]')).toBeVisible()
  await expect(spectator.locator('..').locator('svg.role-check')).toBeHidden()
  await spectator.check()
  await expect(spectator.locator('..').locator('svg.role-check[aria-hidden="true"]')).toBeVisible()
})

test('TV launcher keeps all three destinations visible and supports direct display access', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    const choices = page.locator('.launcher-choice')
    await expect(choices).toHaveCount(3)
    const fits = await choices.evaluateAll((elements) => elements.every((element) =>
      element.getBoundingClientRect().left >= 0 &&
      element.getBoundingClientRect().right <= innerWidth &&
      element.getBoundingClientRect().bottom <= innerHeight * .95))
    expect(fits, `launcher choices should fit at ${viewport.width}x${viewport.height}`).toBe(true)
  }
  await page.getByRole('link', { name: 'Use this as the TV screen', exact: false }).click()
  await expect(page).toHaveURL(/\/display$/)
  await expect(page.getByLabel('Room code')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Use this as the TV screen' })).toBeVisible()
  await expect(page.getByText('Players’ cards and controls never appear on this screen.')).toBeVisible()
})

test('homepage starts on dashboard and supports remote-style navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const choices = page.locator('.launcher-choice')
  const dashboard = choices.filter({ hasText: 'Use this as the TV screen' })
  const host = choices.filter({ hasText: 'Start a game night' })
  const join = choices.filter({ hasText: 'Join a game' })
  await expect(choices.first()).toHaveAttribute('href', '/display')
  await expect(dashboard).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(host).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(join).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(host).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(dashboard).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/display$/)

  await page.goto('/#games')
  await expect(dashboard).not.toBeFocused()
  await expect(page).toHaveURL(/#games$/)
})

test('homepage uses a platform-wide hero and keeps availability clear', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).not.toContainText('yUno')
  await expect(page.locator('.launcher-art')).not.toContainText('yUno')
  const image = page.locator('img.launcher-art')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('alt', '')
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByRole('link', { name: 'Use this as the TV screen', exact: false })).not.toContainText('Test build')
  await expect(page.locator('.game-tile').filter({ hasText: 'PLAYABLE NOW' })).toHaveCount(28)
  await expect(page.getByRole('button', { name: /^Coming soon/ })).toHaveCount(0)
})

test('homepage header and footer use the approved credit layout on phone and desktop', async ({ page }) => {
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const header = page.locator('.site-header')
    const tagline = header.getByText('Browser party games. No apps. No accounts.')
    if (width >= 600) await expect(tagline).toBeVisible()
    else await expect(tagline).toBeHidden()
    const footer = page.getByRole('navigation', { name: 'Footer' })
    await expect(footer.getByRole('link', { name: 'Hall of Fame' })).toHaveAttribute('href', '/leaderboard')
    await expect(page.locator('.footer-brand')).toContainText('by Abhishek Patel')
    const support = page.locator('.footer-support')
    await expect(support).toBeVisible()
    await expect(support).toHaveAttribute('href', 'https://buymeacoffee.com/abhishek.patel')
    await support.focus()
    await expect(support).toBeFocused()
  }
})

test('appearance follows the device until a player chooses and remains available on every route', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Use dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Use dark mode' })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => localStorage.getItem('yayplay.theme'))).toBe('dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  for (const path of ['/', '/host', '/join', '/display', '/leaderboard']) {
    await page.goto(path)
    await expect(page.getByRole('group', { name: 'Appearance' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  }
})

test('light mode keeps selected controls and primary actions readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/join')
  const selectedRole = page.locator('.role-choice input:checked + span')
  await expect(selectedRole).toHaveCSS('background-color', 'rgb(11, 127, 113)')
  await expect(selectedRole).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.getByRole('button', { name: 'New join' })).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.getByRole('button', { name: 'Join via QR Code' })).toHaveCSS('color', 'rgb(0, 111, 98)')

  await page.goto('/host')
  const selectedHostRole = page.locator('.role-choice input:checked + span')
  await expect(selectedHostRole).toHaveCSS('background-color', 'rgb(11, 127, 113)')
  await expect(selectedHostRole).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.getByRole('button', { name: 'Create room' })).toHaveCSS('opacity', '0.58')
})

test('homepage text stays readable on phones and bounded on TV-sized screens', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 720 },
    { width: 390, height: 844 },
    { width: 1920, height: 1080 },
    { width: 3840, height: 2160 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    const sizes = await page.evaluate(() => {
      const size = (selector: string) => parseFloat(getComputedStyle(document.querySelector(selector)!).fontSize)
      return {
        heading: size('.launcher-copy h1'),
        body: size('.launcher-copy > p'),
        detail: size('.launcher-choice small'),
        cardBody: size('.game-tile > p'),
        badge: size('.game-tile .badge'),
      }
    })
    expect(sizes.heading).toBeGreaterThanOrEqual(viewport.width < 600 ? 38 : 48)
    expect(sizes.heading).toBeLessThanOrEqual(viewport.width < 600 ? 48 : 64)
    expect(sizes.body).toBeGreaterThanOrEqual(16)
    expect(sizes.detail).toBeGreaterThanOrEqual(14)
    expect(sizes.cardBody).toBeGreaterThanOrEqual(16)
    expect(sizes.badge).toBeGreaterThanOrEqual(14)
  }
})

test('homepage shelf has balanced equal cards per row and an aligned footer', async ({ page }) => {
  for (const width of [1200, 1280, 1440, 1920, 3840]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const sizes = await page.locator('.game-picker .category').first().locator('.game-tile').evaluateAll((cards) =>
      cards.map((card) => {
        const rect = card.getBoundingClientRect()
        return { width: rect.width, height: rect.height, top: rect.top }
      }))
    const boardSizes = await page.locator('.game-picker .category').nth(1).locator('.game-tile').evaluateAll((cards) =>
      cards.map((card) => {
        const rect = card.getBoundingClientRect()
        return { width: rect.width, height: rect.height, top: rect.top }
      }))
    expect(boardSizes.filter((card) => Math.abs(card.top - boardSizes[0]!.top) < 1)).toHaveLength(4)
    for (const size of [...sizes, ...boardSizes]) {
      expect(Math.abs(size.width - sizes[0]!.width)).toBeLessThan(1)
    }
    const footer = page.locator('.site-footer')
    const brand = footer.locator('.brand')
    const support = footer.locator('.footer-support')
    const links = footer.locator('.footer-links')
    const positions = await Promise.all([brand.boundingBox(), support.boundingBox(), links.boundingBox()])
    expect(positions.every(Boolean)).toBe(true)
    expect(Math.abs((positions[0]!.y + positions[0]!.height / 2) - (positions[1]!.y + positions[1]!.height / 2))).toBeLessThan(2)
    expect(Math.abs((positions[1]!.y + positions[1]!.height / 2) - (positions[2]!.y + positions[2]!.height / 2))).toBeLessThan(2)
  }
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 24px; }' })
  const clipped = await page.locator('.game-picker .game-tile').evaluateAll((cards) =>
    cards.filter((card) => card.scrollWidth > card.clientWidth || card.scrollHeight > card.clientHeight)
      .map((card) => card.querySelector('h4')?.textContent))
  expect(clipped).toEqual([])
  const launcherFits = await page.locator('.launcher-choice').evaluateAll((choices) =>
    choices.every((choice) => choice.scrollWidth <= choice.clientWidth && choice.scrollHeight <= choice.clientHeight))
  expect(launcherFits).toBe(true)
})

test('yUno cards use red, blue, green, yellow and black in 2D and canvas art', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, thisArg, args) {
        if (args[0] === 'webgl' || args[0] === 'webgl2') return null
        return Reflect.apply(target, thisArg, args)
      },
    })
  })
  await mountYunoHand(page)
  const palettes = await page.evaluate(async () => {
    const artPath = '/src/games/yuno/cardArt.ts'
    const { drawCardFace } = await import(artPath)
    const colors = ['red', 'blue', 'green', 'yellow', 'wild']
    return colors.map((color) => {
      const face = document.querySelector<HTMLElement>(`.yuno-face-${color}`)!
      const fallback = getComputedStyle(face).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number)
      const card = color === 'wild' ? { color: null, kind: 'wild' } : { color, kind: 'number', value: 1 }
      const canvas = drawCardFace(card)
      const texture = [...canvas.getContext('2d')!.getImageData(220, 65, 1, 1).data].slice(0, 3)
      return { color, fallback, texture }
    })
  })
  for (const { color, fallback, texture } of palettes) {
    for (const [red, green, blue] of [fallback, texture]) {
      if (color === 'red') expect(red).toBeGreaterThan(green! * 1.5)
      if (color === 'blue') expect(blue).toBeGreaterThan(red! * 1.5)
      if (color === 'green') expect(green).toBeGreaterThan(red! * 1.5)
      if (color === 'yellow') expect(Math.min(red!, green!)).toBeGreaterThan(blue! * 1.5)
      if (color === 'wild') expect(Math.max(red!, green!, blue!)).toBeLessThan(75)
    }
  }
})

test('phone launcher supports vertical navigation and shows the full screen icon', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const choices = page.locator('.launcher-choice')
  const join = choices.filter({ hasText: 'Join a game' })
  const screen = choices.filter({ hasText: 'Use this as the TV screen' })
  // On a phone joining comes first and stands out.
  await expect(choices.first()).toHaveAttribute('href', '/join')
  await expect(join).toHaveClass(/launcher-choice-primary/)
  await expect(screen).not.toHaveClass(/launcher-choice-primary/)
  await expect(join).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(screen).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(screen).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(join).toBeFocused()
  const fullScreen = page.getByRole('button', { name: 'Full screen', exact: true })
  await expect(fullScreen).toBeVisible()
  const inside = await fullScreen.evaluate((button) => {
    const bounds = button.getBoundingClientRect()
    const icon = button.querySelector('svg')!.getBoundingClientRect()
    return icon.width > 0 && icon.left >= bounds.left && icon.right <= bounds.right
  })
  expect(inside).toBe(true)
})

test('catalogue filters preserve a host selection when yUno is hidden', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Card', exact: true }).click()
  await expect(page.locator('.game-tile')).toHaveCount(5)
  await page.getByRole('button', { name: 'Playable now (5)' }).click()
  await expect(page.locator('.game-tile')).toHaveCount(5)
  await page.getByRole('button', { name: 'Party', exact: true }).click()
  await expect(page.locator('.game-tile')).toHaveCount(11)
  await expect(page.getByText('11 games shown.')).toBeVisible()
})

test('public dashboard shows turn and last-card countdowns', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/platform/components/PublicBoard.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { PublicBoard } = await import(viewPath)
    const player = { id: crypto.randomUUID(), name: 'Alex', color: '#b71c1c', avatarId: '01-cat', connected: true }
    const other = { id: crypto.randomUUID(), name: 'Sam', color: '#0d47a1', avatarId: '09-fox', connected: true }
    const state = {
      revision: 1, standingsRevision: 0, gameId: 'game', members: [], hand: null, standings: [],
      game: {
        gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'turn', current: 0,
        direction: 1, activeColor: 'blue', eligiblePlayerIds: [player.id, other.id],
        scores: { [player.id]: 0, [other.id]: 0 }, dqPlayerIds: [],
        players: [player, other], counts: { [player.id]: 2, [other.id]: 7 },
        topCard: { id: 'card', color: null, kind: 'wild4' }, drawCount: 90,
        challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false,
        lastCardPlayerId: null, roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
        turnDurationMs: 30000, turnDeadline: Date.now() + 25000, disconnectDeadline: null,
      },
    }
    const container = document.createElement('main')
    document.body.replaceChildren(container)
    createRoot(container).render(React.createElement(PublicBoard, { state }))
  })
  await expect(page.getByRole('timer')).toContainText('TURN')
  await expect(page.getByRole('img', { name: 'Top card: Wild draw four' })).toBeVisible()
  await expect(page.getByText('Clockwise · blue is active')).toBeVisible()
  await expect(page.locator('.current-turn-copy h1')).toHaveCSS('color', 'rgb(34, 30, 25)')
  await expect(page.locator('.game-player-copy strong').first()).toHaveCSS('color', 'rgb(34, 30, 25)')
  await expect(page.locator('.game-player-avatar').first())
    .toHaveAttribute('data-avatar-id', '01-cat')
})

test('room code and QR options are visible and keyboard accessible', async ({ page }) => {
  await page.goto('/join')
  const code = page.getByLabel('Join via Room Code', { exact: true })
  const scan = page.getByRole('button', { name: 'Join via QR Code', exact: true })
  await expect(code).toBeVisible()
  await expect(scan).toBeVisible()
  await expect(scan).toHaveCSS('text-decoration-line', 'underline')
  await code.focus()
  await page.keyboard.press('Tab')
  await expect(scan).toBeFocused()
})

test('join options fit normal and enlarged narrow screens', async ({ page }) => {
  for (const { width, fontSize } of [{ width: 390, fontSize: 16 }, { width: 320, fontSize: 32 }]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/join')
    await page.addStyleTag({ content: `html { font-size: ${fontSize}px; }` })
    const scan = page.getByRole('button', { name: 'Join via QR Code', exact: true })
    const link = await scan.boundingBox()
    const slots = await page.locator('.room-code-input').boundingBox()
    const label = await page.locator('label[for="room-code"]').boundingBox()
    expect(link).not.toBeNull()
    expect(slots).not.toBeNull()
    expect(label).not.toBeNull()
    if (!link || !slots || !label) throw new Error('Room-code controls are not visible.')
    expect(link.width).toBeGreaterThanOrEqual(44)
    expect(link.height).toBeGreaterThanOrEqual(44)
    expect(link.x).toBeGreaterThanOrEqual(0)
    expect(link.x + link.width).toBeLessThanOrEqual(width)
    expect(label.y + label.height).toBeLessThanOrEqual(slots.y)
    expect(slots.y + slots.height).toBeLessThanOrEqual(link.y)
  }
})

test('scans a room QR locally and stops the camera', async ({ page }) => {
  await page.goto('/join')
  await installFakeCamera(page, `${new URL(page.url()).origin}/join/ABC234`)
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('radio', { name: 'Just watch', exact: true }).check()
  expect(await page.evaluate(() => window.testCamera.calls)).toBe(0)
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByLabel('Room code')).toHaveValue('ABC234', { timeout: 15000 })
  await expect(page.getByLabel('Player name')).toHaveValue('Alex')
  await expect(page.getByRole('radio', { name: 'Just watch', exact: true })).toBeChecked()
  await expect.poll(() => page.evaluate(() => window.testCamera.stream.getTracks()[0]?.readyState)).toBe('ended')
  await expect(page).toHaveURL(/\/join$/)
})

test('rejects a QR from another address and releases the camera on cancel', async ({ page }) => {
  await page.goto('/join')
  await installFakeCamera(page, 'https://other.example/join/ABC234')
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByText('Point your camera at the room QR code.', { exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page.getByText('This QR code uses a different app address.', { exact: false })).toBeVisible({ timeout: 15000 })
  await expect(page.getByLabel('Room code')).toHaveValue('')
  await page.getByRole('button', { name: 'Cancel scan' }).click()
  await expect.poll(() => page.evaluate(() => window.testCamera.stream.getTracks()[0]?.readyState)).toBe('ended')
  await expect(page.getByRole('button', { name: 'Join via QR Code' })).toBeFocused()
})

test('explains camera permission denial and keeps manual entry available', async ({ page }) => {
  await page.goto('/join')
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')),
    })
  })
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByText('Camera permission was denied.', { exact: false })).toBeVisible()
  await page.getByLabel('Room code').fill('ABC234')
  await expect(page.getByLabel('Room code')).toHaveValue('ABC234')
})

test('releases a camera that becomes available after cancellation', async ({ page }) => {
  await page.goto('/join')
  await installFakeCamera(page, `${new URL(page.url()).origin}/join/ABC234`, true)
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByText('Starting camera…')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel scan' }).click()
  await page.evaluate(() => window.testCamera.resolve?.())
  await expect.poll(() => page.evaluate(() => window.testCamera.stream.getTracks()[0]?.readyState)).toBe('ended')
  await expect(page.getByLabel('Room code')).toHaveValue('')
})

test('stops scanning when the page is hidden', async ({ page }) => {
  await page.goto('/join')
  await installFakeCamera(page, 'https://other.example/join/ABC234')
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByText('Point your camera at the room QR code.', { exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page.getByText('This QR code uses a different app address.', { exact: false })).toBeVisible({ timeout: 15000 })
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByText('Camera stopped because this page is no longer visible.', { exact: false })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.testCamera.stream.getTracks()[0]?.readyState)).toBe('ended')
})

test('all code slots remain visible with enlarged text on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/join/abc-234')
  await page.addStyleTag({ content: 'html { font-size: 32px; }' })
  const slotsFit = await page.locator('.room-code-input').evaluate((container) => {
    const bounds = container.getBoundingClientRect()
    return bounds.width <= 320 && [...container.querySelectorAll('.room-code-slots span')].every((slot) => {
      const box = slot.getBoundingClientRect()
      return box.left >= bounds.left - 1 && box.right <= bounds.right + 1
    })
  })
  expect(slotsFit).toBe(true)
  await expect(page.getByLabel('Room code')).toHaveValue('ABC234')
})

test('host explains missing configuration without creating a room', async ({ page }) => {
  await page.goto('/host')
  await expect(page.getByRole('heading', { name: 'Host game night' })).toBeVisible()
  await expect(page.getByRole('note')).toContainText('Keep this host tab open')
  await expect(page.getByRole('alert')).toContainText('Supabase is not configured')
  await expect(page.getByRole('button', { name: 'Create room' })).toBeDisabled()
})

test('TV game view falls back to a readable board without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
        return kind === 'webgl' || kind === 'webgl2' ? null : Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await page.goto('/')
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/games/yuno/HostView.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { default: HostView } = await import(viewPath)
    const container = document.createElement('div')
    document.body.replaceChildren(container)
    const game = {
      gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'turn', current: 1, direction: 1, activeColor: 'red',
      players: [
        { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
        { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
        { id: 'three', name: 'Lee', color: '#1b5e20', connected: true },
      ],
      eligiblePlayerIds: ['one', 'two', 'three'], scores: { one: 0, two: 0, three: 0 }, dqPlayerIds: [],
      counts: { one: 3, two: 5, three: 4 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
      drawCount: 90, challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false,
      lastCardPlayerId: null, roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
      turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
    }
    const root = createRoot(container)
    const render = (value: typeof game) => root.render(React.createElement(HostView, { game: value, onEnd: () => {}, onBackToLobby: () => {} }))
    render(game)
    ;(globalThis as typeof globalThis & { renderYunoAction: () => void }).renderYunoAction = () => render({
      ...game,
      version: 2,
      current: 2,
      activeColor: 'blue',
      topCard: { id: 'blue-seven', color: 'blue', kind: 'number', value: 7 },
    })
  })
  await expect(page.getByRole('alert')).toContainText('3D is unavailable')
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Top card: Red 4' })).toBeVisible()
  await page.evaluate(() => (globalThis as typeof globalThis & { renderYunoAction: () => void }).renderYunoAction())
  await expect(page.getByRole('heading', { name: 'Lee' })).toBeVisible()
  await expect(page.getByText('Sam', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Blue 7', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Sam played Blue 7' })).toBeVisible()
})

test('winner entrance shakes unless reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/games/yuno/HostView.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { default: HostView } = await import(viewPath)
    const container = document.createElement('div')
    document.body.replaceChildren(container)
    const game = {
      gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'finished', current: 0, direction: 1, activeColor: 'red',
      players: [
        { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
        { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
      ],
      eligiblePlayerIds: ['one', 'two'], scores: { one: 520, two: 80 }, dqPlayerIds: [],
      counts: { one: 0, two: 5 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
      drawCount: 90, challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false,
      lastCardPlayerId: null, roundWinnerId: 'one', roundPoints: 80, winnerId: 'one', walkover: false,
      turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
    }
    createRoot(container).render(React.createElement(HostView, { game, onEnd: () => {}, onBackToLobby: () => {} }))
  })
  await expect(page.getByRole('heading', { name: 'Alex reaches 500!' })).toBeVisible()
  await expect(page.locator('.podium-title')).toHaveCSS('font-size', '40px')
  await expect(page.locator('.round-standings')).toBeVisible()
  const moved = await page.locator('.podium').evaluate((element) => {
    const animation = element.getAnimations()[0]
    if (!animation) return false
    animation.pause()
    animation.currentTime = 195
    return Math.abs(new DOMMatrixReadOnly(getComputedStyle(element).transform).m41) > 1
  })
  expect(moved).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.podium')).toHaveCSS('animation-name', 'none')
})

test('phone hand chooses a Wild color before sending an action', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/games/yuno/PhoneView.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { default: PhoneView } = await import(viewPath)
    const container = document.createElement('div')
    const result = document.createElement('output')
    document.body.replaceChildren(container, result)
    const game = {
      gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'turn', current: 0, direction: 1, activeColor: 'red',
      players: [
        { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
        { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
      ],
      eligiblePlayerIds: ['one', 'two'], scores: { one: 0, two: 0 }, dqPlayerIds: [],
      counts: { one: 2, two: 7 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
      drawCount: 90, challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false,
      lastCardPlayerId: null, roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
      turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
    }
    const hand = {
      gameId: 'game', version: 1,
      cards: [{ id: 'wild', color: null, kind: 'wild' }, { id: 'blue', color: 'blue', kind: 'number', value: 2 }],
      playableCardIds: ['wild'], drawnCardId: null, challengeReveal: null,
    }
    createRoot(container).render(React.createElement(PhoneView, {
      game, hand, playerId: 'one', connected: true, pending: false,
      onAction: (action: unknown) => { result.textContent = JSON.stringify(action) },
    }))
  })
  await expect(page.getByRole('button', { name: 'Blue 2' })).toBeDisabled()
  await page.getByRole('button', { name: 'Wild', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Choose the next color' })).toBeVisible()
  await page.getByRole('button', { name: '◆ Blue' }).click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"wild","color":"blue"}')
})

test('affected Wild Draw Four player can accept or challenge', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const reactPath = '/node_modules/.vite/deps/react.js'
    const domPath = '/node_modules/.vite/deps/react-dom_client.js'
    const viewPath = '/src/games/yuno/PhoneView.tsx'
    const { default: React } = await import(reactPath)
    const { default: { createRoot } } = await import(domPath)
    const { default: PhoneView } = await import(viewPath)
    const container = document.createElement('main')
    const result = document.createElement('output')
    document.body.replaceChildren(container, result)
    const players = [
      { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
      { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
    ]
    const game = {
      gameId: crypto.randomUUID(), version: 3, round: 1, dealer: 0,
      phase: 'challenge', current: 0, direction: 1, activeColor: 'blue',
      players, eligiblePlayerIds: ['one', 'two'], scores: { one: 0, two: 0 }, dqPlayerIds: [],
      counts: { one: 1, two: 7 }, topCard: { id: crypto.randomUUID(), color: null, kind: 'wild4' },
      drawCount: 90, challengePlayerId: 'two', challengeDeadline: Date.now() + 60000,
      drawnCardPlayable: false, lastCardPlayerId: null, roundWinnerId: null,
      roundPoints: 0, winnerId: null, walkover: false, turnDurationMs: null,
      turnDeadline: null, disconnectDeadline: null,
    }
    const hand = { gameId: game.gameId, version: 3, cards: [], playableCardIds: [], drawnCardId: null, challengeReveal: null }
    createRoot(container).render(React.createElement(PhoneView, {
      game, hand, playerId: 'two', connected: true, pending: false,
      onAction: (action: unknown) => { result.textContent = JSON.stringify(action) },
    }))
  })
  const accept = page.getByRole('button', { name: 'Accept four' })
  const challenge = page.getByRole('button', { name: 'Challenge' })
  await expect(accept).toBeEnabled()
  await expect(challenge).toBeEnabled()
  await accept.click()
  await expect(page.locator('output')).toHaveText('{"type":"accept-draw-four"}')
})

test('3D player hand shows every card at once and stays tappable on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await mountYunoHand(page)
  await expect(page.locator('.hand-stage')).toHaveClass(/hand-3d-ready/)
  await expect(page.locator('.hand-scene canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Red 1' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"one"}')
  await page.evaluate(() => Reflect.get(window, 'replaceTestHand')())
  await expect(page.locator('.hand-stage')).toHaveClass(/hand-3d-ready/)
  await page.getByRole('button', { name: 'Green 7' }).click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"replacement"}')
  const last = page.getByRole('button', { name: 'Red Draw two' })
  await last.click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"last"}')
  const allVisible = await page.locator('.hand-card').evaluateAll((cards) => cards.every((card) => {
    const box = card.getBoundingClientRect()
    return box.width > 20 && box.left >= 0 && box.right <= innerWidth
  }))
  expect(allVisible).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const contextLost = await page.locator('.hand-scene canvas').evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    extension?.loseContext()
    return !!extension
  })
  expect(contextLost).toBe(true)
  await expect(page.getByRole('status').filter({ hasText: '3D cards are unavailable' })).toBeVisible()
  await last.click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"last"}')
})

test('player can still play cards when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
        return kind === 'webgl' || kind === 'webgl2' ? null : Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await mountYunoHand(page)
  await expect(page.getByRole('status').filter({ hasText: '3D cards are unavailable' })).toBeVisible()
  await expect(page.locator('.hand-stage')).not.toHaveClass(/hand-3d-ready/)
  await page.getByRole('button', { name: 'Blue 2' }).click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"two"}')
})

test('spectators do not load or see the private player hand', async ({ page }) => {
  const handAssets: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('PlayerHandScene')) handAssets.push(request.url())
  })
  await mountYunoHand(page, true)
  await expect(page.getByText('Watching · Alex’s turn')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Your cards' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Red 1' })).toHaveCount(0)
  expect(handAssets).toEqual([])
})

test('routes set safe browser titles and share the same brand icon mark', async ({ page }) => {
  const expected: Array<[string, string]> = [
    ['/', 'YayPlay | Free browser party games, no download or account'],
    ['/host', 'Start a game night | YayPlay'],
    ['/join', 'Join a game | YayPlay'],
    ['/join/ABC234', 'Join a game | YayPlay'],
    ['/display', 'Use this as the TV screen | YayPlay'],
    ['/leaderboard', 'Hall of Fame | YayPlay'],
    ['/unknown-route', 'Page not found | YayPlay'],
  ]
  for (const [path, title] of expected) {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
    expect(await page.title()).not.toContain('ABC234')
    const mark = page.locator('header .brand-mark').first()
    await expect(mark.locator('svg[aria-hidden="true"]')).toBeVisible()
    await expect(mark).not.toContainText('YP')
  }
})

test('homepage shows agreed clarity copy and a phone-only How to play shortcut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByText(
    'Play 28 party, card, board, and word games with friends on the couch or in another city.',
  )).toBeVisible()
  await expect(page.getByRole('link', { name: 'Use this as the TV screen', exact: false })).toBeVisible()

  const shortcut = page.locator('.launcher-how-link')
  await expect(shortcut).toBeVisible()
  await expect(shortcut).toHaveAttribute('href', '#how-it-works')
  const box = await shortcut.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)
  await shortcut.focus()
  await expect(shortcut).toBeFocused()
  await shortcut.click()
  await expect(page).toHaveURL(/#how-it-works$/)

  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await expect(page.locator('.launcher-how-link')).toBeHidden()
})

test('theme buttons meet 44x44 target size without overlap or overflow across routes', async ({ page }) => {
  for (const viewport of [{ width: 320, height: 800 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport)
    for (const path of ['/', '/host', '/join', '/display', '/leaderboard']) {
      await page.goto(path)
      const light = page.getByRole('button', { name: 'Use light mode' })
      const dark = page.getByRole('button', { name: 'Use dark mode' })
      const lightBox = await light.boundingBox()
      const darkBox = await dark.boundingBox()
      expect(lightBox, `${path} light button at ${viewport.width}`).not.toBeNull()
      expect(darkBox, `${path} dark button at ${viewport.width}`).not.toBeNull()
      expect(lightBox!.width).toBeGreaterThanOrEqual(44)
      expect(lightBox!.height).toBeGreaterThanOrEqual(44)
      expect(darkBox!.width).toBeGreaterThanOrEqual(44)
      expect(darkBox!.height).toBeGreaterThanOrEqual(44)
      expect(lightBox!.x + lightBox!.width).toBeLessThanOrEqual(darkBox!.x + 0.5)
      const overflow = await page.evaluate(() => {
        const vw = window.innerWidth
        const sw = document.documentElement.scrollWidth
        const offenders = [...document.querySelectorAll('*')]
          .map((el) => {
            const r = el.getBoundingClientRect()
            return { tag: el.tagName, cls: el.className, right: Math.round(r.right), width: Math.round(r.width) }
          })
          .filter((item) => item.right > vw + 1)
          .slice(0, 5)
        return { sw, vw, offenders }
      })
      expect(overflow.sw <= overflow.vw, `${path} @ ${viewport.width}: ${JSON.stringify(overflow)}`).toBe(true)

      await dark.focus()
      await expect(dark).toBeFocused()
    }
  }
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 32px; }' })
  const headerStats = await page.locator('.site-header').evaluate((header) => {
    const bounds = header.getBoundingClientRect()
    const light = header.querySelector<HTMLButtonElement>('button[aria-label="Use light mode"]')!.getBoundingClientRect()
    const dark = header.querySelector<HTMLButtonElement>('button[aria-label="Use dark mode"]')!.getBoundingClientRect()
    return {
      scrollWidth: header.scrollWidth,
      clientWidth: header.clientWidth,
      headerRight: bounds.right,
      light: { width: light.width, height: light.height, right: light.right },
      dark: { width: dark.width, height: dark.height, left: dark.left, right: dark.right },
    }
  })
  expect(headerStats.scrollWidth, JSON.stringify(headerStats)).toBeLessThanOrEqual(headerStats.clientWidth + 1)
  expect(headerStats.light.width).toBeGreaterThanOrEqual(44)
  expect(headerStats.light.height).toBeGreaterThanOrEqual(44)
  expect(headerStats.dark.width).toBeGreaterThanOrEqual(44)
  expect(headerStats.dark.height).toBeGreaterThanOrEqual(44)
  expect(headerStats.light.right).toBeLessThanOrEqual(headerStats.dark.left + 0.5)
  expect(headerStats.dark.right).toBeLessThanOrEqual(headerStats.headerRight + 1)
})

test('recovery code copy handles success, failure, and unavailable clipboard without clearing errors', async ({ page }) => {
  await page.route('**/src/platform/components/lobby/useIdentity.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export function useIdentity() {
        return {
          state: { phase: 'ready', userId: 'player-1' },
          token: null,
          resetKey: 0,
          setToken() {},
          async establish() { return 'player-1' },
          async forget() {},
        }
      }
    `,
  }))
  await page.route('**/src/platform/lib/clientRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export * from '/src/platform/lib/clientRoom.ts?original'
      export const codelessReturnEnabled = () => false
      export function readParticipant() { return null }
      export function forgetParticipant() {}
      export function saveParticipant() {}
      export function createRecoveryCode() { return 'RECOV234' }
      export function isFinalJoinError() { return true }
      export async function leaveRoom() {}
      export async function requestSeat() {}
      export async function roomAvailable() { return true }
      export async function updateMemberAppearance(_roomId, color, avatarId) { return { color, avatarId } }
      export async function joinRoom() {
        return {
          room: { id: 'room-1', code: 'ABC234' },
          participant: {
            roomCode: 'ABC234',
            playerId: 'player-1',
            name: 'Alex',
            color: '#00a492',
            avatarId: '01-cat',
            recoveryCode: 'RECOV234',
          },
        }
      }
      export async function recoverRoom() { return joinRoom() }
    `,
  }))
  await page.route('**/src/platform/lib/playerSession.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export class PlayerSession {
        constructor(_result, callbacks) { this.callbacks = callbacks }
        async connect() {
          this.callbacks.onUpdate({
            connected: true,
            expired: false,
            pending: false,
            canRetry: false,
            state: {
              members: [{ id: 'player-1', name: 'Alex', role: 'player', requestedRole: 'player', connected: true }],
              standings: [],
              game: null,
              hand: null,
            },
          })
          this.callbacks.onError('Unrelated room warning')
        }
        async disconnect() {}
        async leaveMatch() {}
        requestSync() {}
        notifyMemberRemoved() {}
        restore() {}
        retry() {}
        dispatch() {}
        seat() {}
      }
    `,
  }))
  await page.addInitScript(() => {
    const state = { mode: 'ok' as 'ok' | 'fail' | 'missing', last: '' }
    Reflect.set(window, 'testClipboard', state)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      get() {
        if (state.mode === 'missing') return undefined
        return {
          writeText(text: string) {
            if (state.mode === 'fail') return Promise.reject(new Error('denied'))
            state.last = text
            return Promise.resolve()
          },
        }
      },
    })
  })

  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button', { name: 'Join room' }).click()
  await expect(page.getByText('RECOV234')).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Unrelated room warning' })).toBeVisible()

  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Place code copied.' })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Unrelated room warning' })).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'testClipboard').last)).toBe('RECOV234')

  await page.evaluate(() => { Reflect.get(window, 'testClipboard').mode = 'fail' })
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByText('Place code copied.')).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Could not copy the place code. Select and save it manually.' })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Unrelated room warning' })).toBeVisible()

  await page.evaluate(() => { Reflect.get(window, 'testClipboard').mode = 'missing' })
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Could not copy the place code. Select and save it manually.' })).toBeVisible()

  await page.getByRole('button', { name: 'Leave room' }).click()
  await expect(page.getByText('Could not copy the place code. Select and save it manually.')).toHaveCount(0)
})

test('host invite link copy and accessible End room dialog work cleanly', async ({ page }) => {
  await page.route('**/src/platform/components/lobby/useIdentity.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export function useIdentity() {
        return {
          state: { phase: 'ready', userId: 'host-1' },
          token: null,
          resetKey: 0,
          setToken() {},
          async establish() { return 'host-1' },
          async forget() {},
        }
      }
    `,
  }))
  await page.route('**/src/platform/lib/hostRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export async function createHostRoom() { return { id: 'room-1', code: 'ABC234', hostUserId: 'host-1' } }
      export async function createPlayingHostRoom() { return createHostRoom() }
      export async function setHostSeat() {}
      export async function closeRoom() {}
      export function parseMembers(value) { return Array.isArray(value) ? value : [] }
      export async function fetchMembers() { return [] }
      export async function heartbeat() {}
      export async function setPresence() {}
      export async function startRoomGame() { return { gameId: 'game-1', roster: [] } }
      export async function returnToLobby() {}
      export async function fetchRoomStandings() { return [] }
      export async function settleMatch() {}
      export async function disqualifyPlayer() {}
      export async function setRoomLock() {}
      export async function kickMember() {}
      export async function approveDisplayPairing() { return { pairCode: 'ABC234', displayUserId: 'display-1' } }
      export async function reserveRoomCode() { return createHostRoom() }
    `,
  }))
  await page.route('**/src/platform/lib/hostSession.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export class HostSession {
        constructor(_room, callbacks) { this.callbacks = callbacks }
        async connect() {
          this.callbacks.onUpdate({
            connected: true,
            members: [],
            standings: [],
            game: null,
            localPlayerId: null,
            localHand: null,
            localPending: false,
            starting: false,
            transitioning: false,
            resultStatus: 'idle',
            resultError: null,
          })
          this.callbacks.onError('Unrelated connection note')
        }
        async disconnect() {}
        requestSync() {}
        notifyMemberRemoved() {}
        restore() {}
        lobby() {}
        nextRound() {}
        start() {}
        dispatchLocal() {}
      }
    `,
  }))
  await page.addInitScript(() => {
    const state = { mode: 'ok' as 'ok' | 'fail' | 'missing', last: '' }
    Reflect.set(window, 'testClipboard', state)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      get() {
        if (state.mode === 'missing') return undefined
        return {
          writeText(text: string) {
            if (state.mode === 'fail') return Promise.reject(new Error('denied'))
            state.last = text
            return Promise.resolve()
          },
        }
      },
    })
  })

  await page.goto('/host')
  await page.getByRole('button', { name: 'Create room' }).click()
  const expectedUrl = `${new URL(page.url()).origin}/join/ABC234`
  await expect(page.getByText('Anyone with this link can request to join this room.')).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Unrelated connection note' })).toBeVisible()

  await page.getByRole('button', { name: 'Copy invite link' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Invite link copied.' })).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'testClipboard').last)).toBe(expectedUrl)

  await page.evaluate(() => { Reflect.get(window, 'testClipboard').mode = 'fail' })
  await page.getByRole('button', { name: 'Copy invite link' }).click()
  await expect(page.getByText('Invite link copied.')).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Could not copy the invite link. Select and copy it manually.' })).toBeVisible()
  await expect(page.getByLabel('Invite link')).toHaveValue(expectedUrl)
  await expect(page.getByRole('alert').filter({ hasText: 'Unrelated connection note' })).toBeVisible()

  const endButton = page.getByRole('button', { name: 'End room' })
  await endButton.click()
  const dialog = page.getByRole('dialog', { name: 'End this room?' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(endButton).toBeFocused()

  await endButton.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'End room' }).click()
  await expect(page.getByRole('heading', { name: 'Host game night' })).toBeVisible()
})

test('routes include profile, privacy, terms and unknown routes with safe titles and back links', async ({ page }) => {
  const expected: Array<[string, string]> = [
    ['/profile', 'Profile | YayPlay'],
    ['/privacy', 'Privacy Policy | YayPlay'],
    ['/terms', 'Terms of Use | YayPlay'],
    ['/unknown-route', 'Page not found | YayPlay'],
    ['/join/a/b/c', 'Page not found | YayPlay'],
  ]
  for (const [path, title] of expected) {
    await page.goto(path)
    await expect(page).toHaveTitle(title)
    await expect(page.getByRole('group', { name: 'Appearance' })).toBeVisible()
  }

  await page.goto('/unknown-route')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await expect(page.getByText('That page does not exist.')).toBeVisible()
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL(/\/$/)

  const footer = page.getByRole('navigation', { name: 'Footer' })
  await expect(footer.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
  await expect(footer.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
  await expect(footer.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms')
})

test('privacy policy switches between English and Hindi and terms omits language toggle', async ({ page }) => {
  await page.goto('/privacy')
  const en = page.getByRole('button', { name: 'EN', exact: true })
  const hi = page.getByRole('button', { name: 'हिन्दी', exact: true })
  await expect(en).toHaveAttribute('aria-pressed', 'true')
  await expect(hi).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible()
  await expect(page.getByText('India DPDP Act, 2023 notice & your rights')).toBeVisible()
  await expect(page.getByText('Data Protection Board of India (DPBI)')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')

  await hi.click()
  await expect(hi).toHaveAttribute('aria-pressed', 'true')
  await expect(en).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('heading', { name: 'गोपनीयता नीति (संक्षिप्त)' })).toBeVisible()
  await expect(page.getByText('भारत के DPDP अधिनियम 2023 के तहत')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')

  await en.click()
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible()

  await page.goto('/terms')
  await expect(page.getByRole('heading', { name: 'Terms of Use' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Language' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to YayPlay' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('secondary pages fit narrow phone widths without horizontal scrolling', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/display', '/profile', '/privacy', '/terms', '/unknown-route']) {
      await page.goto(path)
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      expect(fits, `${path} should fit within ${width}px`).toBe(true)
    }
    await page.goto('/privacy')
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click()
    const hiFits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(hiFits, `/privacy (Hindi) should fit within ${width}px`).toBe(true)
  }
})

test('profile page enforces DPDP 18+ consent gate before sign-in actions', async ({ page }) => {
  await page.goto('/profile')
  await expect(page.getByRole('heading', { name: 'Optional profile' })).toBeVisible()
  const consent = page.getByRole('checkbox')
  const google = page.getByRole('button', { name: 'Continue with Google' })
  const sendCode = page.getByRole('button', { name: 'Send verification code' })

  await expect(consent).not.toBeChecked()
  await expect(google).toBeDisabled()
  await expect(sendCode).toBeDisabled()

  await consent.check()
  await expect(google).toBeEnabled()
  await expect(sendCode).toBeEnabled()

  await consent.uncheck()
  await expect(google).toBeDisabled()
  await expect(sendCode).toBeDisabled()

  await page.getByRole('link', { name: 'Privacy Policy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
})

test('display page normalizes room codes, disables invalid connect and explains missing config', async ({ page }) => {
  await page.goto('/display')
  const code = page.getByLabel('Room code')
  const connect = page.getByRole('button', { name: 'Use this code' })
  const pair = page.getByRole('button', { name: 'Show pairing QR' })

  await expect(connect).toBeDisabled()
  await expect(pair).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('Supabase is not configured')
  await code.fill('ab-c2!34')
  await expect(code).toHaveValue('ABC234')
  await expect(connect).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Mute sound effects' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to YayPlay' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('join form validates invalid room code and empty name before joining', async ({ page }) => {
  await page.route('**/src/platform/components/lobby/useIdentity.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export function useIdentity() {
        return {
          state: { phase: 'ready', userId: 'player-1' },
          token: null,
          resetKey: 0,
          setToken() {},
          async establish() { return 'player-1' },
          async forget() {},
        }
      }
    `,
  }))
  await page.route('**/src/platform/lib/clientRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export * from '/src/platform/lib/clientRoom.ts?original'
      export function readParticipant() { return null }
      export function forgetParticipant() {}
      export function saveParticipant() {}
      export function createRecoveryCode() { return 'RECOV234' }
      export function isFinalJoinError() { return true }
      export async function leaveRoom() {}
      export async function requestSeat() {}
      export async function roomAvailable() { return true }
      export async function updateMemberAppearance(_roomId, color, avatarId) { return { color, avatarId } }
      export async function joinRoom({ roomCode, name }) {
        if (!roomCode || roomCode.length !== 6) throw new Error('Enter the 6-character room code.')
        if (!name || !name.trim()) throw new Error('Enter your player name.')
        throw new Error('Unexpected join call.')
      }
      export const codelessReturnEnabled = () => false
      export async function recoverRoom({ roomCode, recoveryCode }) {
        if (!roomCode || roomCode.length !== 6) throw new Error('Enter the 6-character room code.')
        if (!recoveryCode || recoveryCode.length !== 8) throw new Error('Enter the 8-character recovery code.')
        throw new Error('Unexpected recover call.')
      }
    `,
  }))

  await page.goto('/join')
  await page.getByLabel('Room code').fill('ABC')
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button', { name: 'Join room' }).click()
  await expect(page.getByRole('alert')).toContainText('Enter the 6-character room code.')

  await page.getByLabel('Room code').fill('ABC234')
  await page.getByLabel('Player name').fill('   ')
  await page.getByRole('button', { name: 'Join room' }).click()
  await expect(page.getByRole('alert')).toContainText('Enter your player name.')

  await page.getByRole('button', { name: 'Get my place back' }).click()
  await page.getByLabel('My place code').fill('ABCD')
  await page.locator('form button[type="submit"]').click()
  await expect(page.getByRole('alert')).toContainText('Enter the 8-character recovery code.')
})

test('Hall of Fame renders ready standings and empty state honestly', async ({ page }) => {
  await page.route('**/src/platform/lib/profileHistory.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export async function fetchPersonalHistory() { return { entries: [] } }
      export async function deletePersonalHistoryEntry() {}
      export async function fetchHallOfFame() {
        return {
          status: 'ready',
          totalPublishedGames: 4,
          leaders: [
            { id: '1', alias: 'Maya', avatarId: '09-fox', color: '#00A492', gameId: 'yuno', wins: 3 },
            { id: '2', alias: 'Rohan', avatarId: '01-cat', color: '#D97706', gameId: 'yuno', wins: 1 },
          ],
        }
      }
    `,
  }))
  await page.goto('/leaderboard')
  await expect(page.getByRole('heading', { name: 'Hall of Fame' })).toBeVisible()
  await expect(page.getByText('Published games')).toBeVisible()
  await expect(page.locator('.hof-list li')).toHaveCount(2)
  await expect(page.getByText('3 wins')).toBeVisible()
  await expect(page.getByText('1 win')).toBeVisible()

  await page.unroute('**/src/platform/lib/profileHistory.ts')
  await page.route('**/src/platform/lib/profileHistory.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export async function fetchPersonalHistory() { return { entries: [] } }
      export async function deletePersonalHistoryEntry() {}
      export async function fetchHallOfFame() { return { status: 'empty' } }
    `,
  }))
  await page.reload()
  await expect(page.getByText('Saved results are coming soon. Opted-in games will appear here.')).toBeVisible()
  await expect(page.locator('.hof-list')).toHaveCount(0)
  await page.getByRole('link', { name: 'Optional profile' }).click()
  await expect(page).toHaveURL(/\/profile$/)
})

test('theme toggle switches light and dark modes and persists across all routes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Use dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await page.evaluate(() => localStorage.getItem('yayplay.theme'))).toBe('dark')

  await page.getByRole('button', { name: 'Use light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.evaluate(() => localStorage.getItem('yayplay.theme'))).toBe('light')

  for (const path of ['/host', '/join', '/display', '/leaderboard', '/profile', '/privacy', '/terms']) {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('button', { name: 'Use light mode' })).toHaveAttribute('aria-pressed', 'true')
  }
})

test('phone live game shell uses 100dvh layout and opens Key and Menu drawers cleanly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/src/platform/components/lobby/useIdentity.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export function useIdentity() {
        return {
          state: { phase: 'ready', userId: 'player-1' },
          token: null,
          resetKey: 0,
          setToken() {},
          async establish() { return 'player-1' },
          async forget() {},
        }
      }
    `,
  }))
  await page.route('**/src/platform/lib/clientRoom.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export * from '/src/platform/lib/clientRoom.ts?original'
      export function readParticipant() { return null }
      export function forgetParticipant() {}
      export function saveParticipant() {}
      export function createRecoveryCode() { return 'RECOV234' }
      export function isFinalJoinError() { return true }
      export async function leaveRoom() {}
      export async function requestSeat() {}
      export async function roomAvailable() { return true }
      export async function updateMemberAppearance(_roomId, color, avatarId) { return { color, avatarId } }
      export async function joinRoom() {
        return {
          room: { id: '11111111-1111-4111-8111-111111111111', code: 'ABC234' },
          participant: {
            roomCode: 'ABC234',
            playerId: 'player-1',
            name: 'Alex',
            color: '#00a492',
            avatarId: '01-cat',
            recoveryCode: 'RECOV234',
          },
        }
      }
      export async function recoverRoom() { return joinRoom() }
    `,
  }))
  await page.route('**/src/platform/lib/playerSession.ts', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      export class PlayerSession {
        constructor(_result, callbacks) { this.callbacks = callbacks }
        async connect() {
          this.callbacks.onUpdate({
            connected: true,
            expired: false,
            pending: false,
            canRetry: false,
            state: {
              members: [{ id: 'player-1', name: 'Alex', role: 'player', requestedRole: 'player', connected: true }],
              standings: [],
              game: {
                gameId: 'game-1', version: 1, round: 1, dealer: 0, phase: 'turn', current: 0, direction: 1,
                activeColor: 'red',
                players: [{ id: 'player-1', name: 'Alex', color: '#00a492', connected: true }],
                eligiblePlayerIds: ['player-1'], dqPlayerIds: [],
                scores: { 'player-1': 0 }, counts: { 'player-1': 2 },
                topCard: { id: 'top-1', color: 'red', kind: 'number', value: 4 },
                drawCount: 90, challengePlayerId: null, challengeDeadline: null,
                drawnCardPlayable: false, lastCardPlayerId: null,
                roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
                turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
              },
              hand: {
                gameId: 'game-1', version: 1,
                cards: [
                  { id: 'c1', color: 'red', kind: 'number', value: 1 },
                  { id: 'c2', color: 'blue', kind: 'number', value: 2 },
                ],
                playableCardIds: ['c1'],
              },
            },
          })
        }
        async disconnect() {}
        async leaveMatch() {}
        requestSync() {}
        notifyMemberRemoved() {}
        restore() {}
        retry() {}
        dispatch() {}
        seat() {}
      }
    `,
  }))

  await page.goto('/join/ABC234')
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button', { name: 'Join room' }).click()

  const shell = page.locator('.phone-live-shell')
  await expect(shell).toBeVisible()
  expect((await shell.boundingBox())!.height).toBeGreaterThanOrEqual(700)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth &&
    document.documentElement.scrollHeight <= window.innerHeight)).toBe(true)

  await page.getByRole('button', { name: 'How to play yUno' }).click()
  await expect(page.getByRole('dialog', { name: 'How to play yUno' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Menu' }).click()
  const menuDialog = page.getByRole('dialog', { name: 'Room menu · ABC234' })
  await expect(menuDialog).toBeVisible()
  await expect(menuDialog.getByText('RECOV234')).toHaveCount(0)
  await expect(menuDialog.getByRole('link', { name: 'Optional profile' })).toHaveAttribute('href', '/profile')
  await expect(menuDialog.getByRole('button', { name: 'Refresh' })).toBeVisible()
  await expect(menuDialog.getByRole('button', { name: 'Leave room' })).toBeVisible()
  await menuDialog.getByRole('button', { name: 'Close' }).click()
  await expect(menuDialog).toBeHidden()
})
