import type { Card, Color } from './types'

export const colorNames: Record<Color, string> = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }
export const colorSymbols: Record<Color, string> = { red: '●', blue: '◆', green: '■', yellow: '▲' }
export const cardFaceColors: Record<Color | 'wild', string> = {
  red: '#e51b23', blue: '#1670d2', green: '#119a45', yellow: '#f4db28', wild: '#161616',
}

export function cardName(card: Card): string {
  const name = card.kind === 'number' ? String(card.value) : {
    skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four',
  }[card.kind]
  return card.color === null ? name : `${colorNames[card.color]} ${name}`
}

export function cardMark(card: Card): string {
  return card.kind === 'number' ? String(card.value) : {
    skip: 'SKIP', reverse: '↔', draw2: '+2', wild: 'WILD', wild4: '+4',
  }[card.kind]
}

export function drawCardFace(card: Card): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 368
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Card artwork is unavailable.')

  ctx.fillStyle = '#fff4ff'
  ctx.beginPath()
  ctx.roundRect(0, 0, 256, 368, 18)
  ctx.fill()
  const gradient = ctx.createLinearGradient(0, 0, 256, 368)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.12)')
  gradient.addColorStop(.68, 'rgba(0, 0, 0, 0)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)')
  ctx.fillStyle = cardFaceColors[card.color ?? 'wild']
  ctx.beginPath()
  ctx.roundRect(7, 7, 242, 354, 13)
  ctx.fill()
  ctx.fillStyle = gradient
  ctx.fill()

  ctx.save()
  ctx.translate(128, 184)
  ctx.rotate(-.08)
  ctx.beginPath()
  for (let i = 0; i < 20; i += 1) {
    const angle = i * Math.PI / 10 - Math.PI / 2
    const radius = i % 2 ? 73 : 96
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = '#ffde5c'
  ctx.fill()
  ctx.strokeStyle = '#fff4c9'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#46173d'
  ctx.font = `900 ${card.kind === 'number' || card.kind === 'reverse' ? 100 : 55}px Nunito, sans-serif`
  ctx.fillText(cardMark(card), 128, 184, 145)
  ctx.fillStyle = '#211426'
  ctx.beginPath()
  ctx.roundRect(13, 14, 108, 32, 6)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(13, 320, 70, 32, 6)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = '900 23px Nunito, sans-serif'
  ctx.fillText(card.color ? `${colorSymbols[card.color]} ${colorNames[card.color]}` : '✦ Wild', 18, 38, 98)
  ctx.font = '900 21px Nunito, sans-serif'
  ctx.fillText(cardMark(card), 18, 345, 60)
  return canvas
}
