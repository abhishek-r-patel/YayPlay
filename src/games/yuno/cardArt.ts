import type { Card, Color } from './types'

export const colorNames: Record<Color, string> = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }
export const colorSymbols: Record<Color, string> = { red: '●', blue: '◆', green: '■', yellow: '▲' }
export const cardFaceColors: Record<Color | 'wild', string> = {
  red: '#A92D32', blue: '#1F5796', green: '#1E6D61', yellow: '#D5A32B', wild: '#232830',
}

export function cardName(card: Card): string {
  const name = card.kind === 'number' ? String(card.value) : {
    skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four',
  }[card.kind]
  return card.color === null ? name : `${colorNames[card.color]} ${name}`
}

export function cardMark(card: Card): string {
  return card.kind === 'number' ? String(card.value) : {
    skip: '⊘', reverse: '⇄', draw2: '+2', wild: 'WILD', wild4: '+4',
  }[card.kind]
}

export function drawCardFace(card: Card): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 368
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Card artwork is unavailable.')

  const isYellow = card.color === 'yellow'
  const ink = isYellow ? '#241A04' : '#FAF6EE'

  // Thick warm-cream cardstock border
  ctx.fillStyle = '#F3ECE0'
  ctx.beginPath()
  ctx.roundRect(0, 0, 256, 368, 22)
  ctx.fill()

  // Matte pigment face matching yuno-3d.jpg
  ctx.fillStyle = cardFaceColors[card.color ?? 'wild']
  ctx.beginPath()
  ctx.roundRect(11, 11, 234, 346, 15)
  ctx.fill()

  // Subtle linen-weave crosshatch micro-texture
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(11, 11, 234, 346, 15)
  ctx.clip()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)'
  ctx.lineWidth = 1
  for (let y = 12; y < 358; y += 4) {
    ctx.beginPath(); ctx.moveTo(11, y); ctx.lineTo(245, y); ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)'
  for (let x = 12; x < 246; x += 4) {
    ctx.beginPath(); ctx.moveTo(x, 11); ctx.lineTo(x, 357); ctx.stroke()
  }
  // Soft top-left studio light
  const sheen = ctx.createRadialGradient(72, 68, 12, 128, 184, 240)
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)')
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)')
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)')
  ctx.fillStyle = sheen
  ctx.fillRect(11, 11, 234, 346)
  ctx.restore()

  // Center mark or 4-quadrant Wild emblem
  if (card.color === null && card.kind === 'wild') {
    const cx = 128, cy = 184, r = 56
    const wedges: Array<[number, number, string]> = [
      [0, Math.PI / 2, '#1F5796'],
      [Math.PI / 2, Math.PI, '#D5A32B'],
      [Math.PI, Math.PI * 1.5, '#A92D32'],
      [Math.PI * 1.5, Math.PI * 2, '#1E6D61'],
    ]
    for (const [start, end, fill] of wedges) {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, r, start, end)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = '#F3ECE0'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = isYellow ? 'rgba(255, 255, 255, 0.32)' : 'rgba(0, 0, 0, 0.25)'
    ctx.font = `700 ${card.kind === 'number' || card.kind === 'reverse' || card.kind === 'skip' ? 116 : 86}px Fredoka, Nunito, sans-serif`
    ctx.fillText(cardMark(card), 128, 188, 180)
    ctx.fillStyle = ink
    ctx.fillText(cardMark(card), 128, 184, 180)
  }

  // Top-left color-blind shape + name
  ctx.fillStyle = ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = '800 22px Nunito, sans-serif'
  ctx.fillText(card.color ? `${colorSymbols[card.color]} ${colorNames[card.color]}` : '✦ Wild', 24, 44, 180)

  // Bottom-right rotated corner mark
  ctx.save()
  ctx.translate(232, 326)
  ctx.rotate(Math.PI)
  ctx.textAlign = 'left'
  ctx.font = '800 24px Fredoka, Nunito, sans-serif'
  ctx.fillText(card.kind === 'wild' ? 'W' : cardMark(card), 0, 0, 80)
  ctx.restore()
  return canvas
}
