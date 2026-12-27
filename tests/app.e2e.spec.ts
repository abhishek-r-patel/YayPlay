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

test('local fonts load and app pages have no em dashes', async ({ page }) => {
  await page.goto('/')
  const fonts = await page.evaluate(async () => ({
    heading: (await document.fonts.load('700 16px Fredoka')).length,
    body: (await document.fonts.load('400 16px Nunito')).length,
  }))
  expect(fonts.heading).toBeGreaterThan(0)
  expect(fonts.body).toBeGreaterThan(0)
  await expect(page.locator('.brand')).toHaveCSS('font-family', /Fredoka/)
  await expect(page.getByRole('link', { name: 'Host on TV' })).toHaveCSS('font-family', /Nunito/)
  await expect(page.locator('.game-tile h4').first()).toHaveCSS('font-family', /Fredoka/)
  for (const path of ['/', '/host', '/join']) {
    await page.goto(path)
    expect(await page.title()).not.toContain('—')
    expect(await page.locator('body').innerText()).not.toContain('—')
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
  const spectator = page.getByRole('radio', { name: 'Spectator', exact: true })
  await expect(player).toBeChecked()
  await player.focus()
  await player.press('ArrowRight')
  await expect(spectator).toBeChecked()
  await player.locator('..').click()
  await expect(player).toBeChecked()
})

test('action icons preserve accessible labels and role selection cues', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Host on TV', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Join with Code', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible()
  await page.goto('/join')
  const player = page.getByRole('radio', { name: 'Player', exact: true })
  const spectator = page.getByRole('radio', { name: 'Spectator', exact: true })
  await expect(player.locator('..').locator('svg.role-check[aria-hidden="true"]')).toBeVisible()
  await expect(spectator.locator('..').locator('svg.role-check')).toBeHidden()
  await spectator.check()
  await expect(spectator.locator('..').locator('svg.role-check[aria-hidden="true"]')).toBeVisible()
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
  await page.getByRole('radio', { name: 'Spectator', exact: true }).check()
  expect(await page.evaluate(() => window.testCamera.calls)).toBe(0)
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
  await expect(page.getByLabel('Room code')).toHaveValue('ABC234', { timeout: 15000 })
  await expect(page.getByLabel('Player name')).toHaveValue('Alex')
  await expect(page.getByRole('radio', { name: 'Spectator', exact: true })).toBeChecked()
  await expect.poll(() => page.evaluate(() => window.testCamera.stream.getTracks()[0]?.readyState)).toBe('ended')
  await expect(page).toHaveURL(/\/join$/)
})

test('rejects a QR from another address and releases the camera on cancel', async ({ page }) => {
  await page.goto('/join')
  await installFakeCamera(page, 'https://other.example/join/ABC234')
  await page.getByRole('button', { name: 'Join via QR Code' }).click()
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
  await expect(page.getByRole('heading', { name: 'Host game night.' })).toBeVisible()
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
      gameId: 'game', version: 1, round: 1, dealer: 0, phase: 'turn', current: 0, direction: 1, activeColor: 'red',
      players: [
        { id: 'one', name: 'Alex', color: '#b71c1c', connected: true },
        { id: 'two', name: 'Sam', color: '#0d47a1', connected: true },
      ],
      eligiblePlayerIds: ['one', 'two'], scores: { one: 0, two: 0 }, dqPlayerIds: [],
      counts: { one: 3, two: 5 }, topCard: { id: 'top', color: 'red', kind: 'number', value: 4 },
      drawCount: 90, challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false,
      lastCardPlayerId: null, roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
      turnDurationMs: null, turnDeadline: null, disconnectDeadline: null,
    }
    createRoot(container).render(React.createElement(HostView, { game, onEnd: () => {}, onBackToLobby: () => {} }))
  })
  await expect(page.getByRole('alert')).toContainText('3D is unavailable')
  await expect(page.getByText('Alex (Player 1)’s turn')).toBeVisible()
  await expect(page.getByText('red 4')).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Alex (Player 1) reaches 500!' })).toBeVisible()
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
  await page.getByRole('button', { name: '◆ Blue' }).click()
  await expect(page.locator('output')).toHaveText('{"type":"play","cardId":"wild","color":"blue"}')
})
