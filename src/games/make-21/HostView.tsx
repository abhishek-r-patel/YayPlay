import { useCallback, useState } from 'react'
import * as THREE from 'three'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import { formatCard } from './logic'
import type { PlayingCard } from './logic'

function createBlackjackFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(512, 340, 60, 512, 512, 520)
  grad.addColorStop(0, '#226B56')
  grad.addColorStop(0.7, '#154639')
  grad.addColorStop(1, '#0D2B23')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1024, 1024)

  ctx.strokeStyle = 'rgba(217, 164, 65, 0.72)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(512, 260, 460, 0.14 * Math.PI, 0.86 * Math.PI)
  ctx.stroke()
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(512, 260, 420, 0.14 * Math.PI, 0.86 * Math.PI)
  ctx.stroke()

  ctx.fillStyle = 'rgba(245, 224, 168, 0.88)'
  ctx.font = 'bold 28px Fredoka, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('BLACKJACK PAYS 3 TO 2', 512, 470)
  ctx.font = 'bold 21px Nunito, sans-serif'
  ctx.fillText('DEALER STANDS ON ALL 17s', 512, 508)
  ctx.fillText('PLAY MONEY ONLY', 512, 540)

  const tex = new THREE.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

function createCardFaceTexture(label: string, isRed: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 360
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FAF6EE'
  ctx.fillRect(0, 0, 256, 360)
  ctx.strokeStyle = '#C9BEAA'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 240, 344)
  ctx.fillStyle = isRed ? '#B92930' : '#1B1F27'
  ctx.font = 'bold 54px Fredoka, sans-serif'
  ctx.fillText(label, 24, 68)
  ctx.font = 'bold 98px Fredoka, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 128, 214)
  return new THREE.CanvasTexture(canvas)
}

function buildBlackjackTable(
  ctx: SceneContext,
  dealerVisible: PlayingCard[],
  dealerHiddenCount: number,
  players: GenericPublicState['players'],
  summary: Array<{ playerId: string; totalBet: number }>,
) {
  ctx.content.clear()
  const feltTex = createBlackjackFeltTexture()
  const matMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.9, 4.9, 0.08, 48),
    new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.9 }),
  )
  matMesh.position.y = 0.04
  matMesh.receiveShadow = true
  ctx.content.add(matMesh)

  // Dealer shoe
  const shoe = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.55, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.32, metalness: 0.45 }),
  )
  shoe.position.set(2.8, 0.3, -1.7)
  shoe.rotation.y = -0.35
  shoe.castShadow = true
  ctx.content.add(shoe)

  const backMat = new THREE.MeshStandardMaterial({ color: 0x1f5796, roughness: 0.45 })
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.6 })
  const cardGeo = new THREE.BoxGeometry(0.96, 0.04, 1.38)

  // Dealer cards with face textures
  const totalDealer = dealerVisible.length + dealerHiddenCount
  dealerVisible.forEach((card, i) => {
    const label = formatCard(card)
    const isRed = card.suit === 'H' || card.suit === 'D'
    const faceMat = new THREE.MeshStandardMaterial({ map: createCardFaceTexture(label, isRed), roughness: 0.5 })
    const mesh = new THREE.Mesh(cardGeo, [sideMat, sideMat, faceMat, backMat, sideMat, sideMat])
    mesh.position.set((i - (totalDealer - 1) / 2) * 1.12, 0.12, -1.65)
    mesh.castShadow = true
    mesh.userData.slideIn = true
    mesh.userData.targetX = mesh.position.x
    ctx.content.add(mesh)
  })
  for (let h = 0; h < dealerHiddenCount; h++) {
    const i = dealerVisible.length + h
    const hole = new THREE.Mesh(cardGeo, backMat)
    hole.position.set((i - (totalDealer - 1) / 2) * 1.12, 0.12, -1.65)
    hole.castShadow = true
    ctx.content.add(hole)
  }

  // Player curved seats with stacked beveled chips & angled card pairs
  const chipColors = [0xd4474d, 0xd9a441, 0x1f5796, 0x0fa695, 0x8f6820, 0xb63237]
  players.forEach((p, idx) => {
    const angle = 0.22 * Math.PI + (idx / Math.max(1, players.length - 1)) * 0.56 * Math.PI
    const x = Math.cos(angle) * 3.1
    const z = Math.sin(angle) * 2.55 - 0.1
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 28),
      new THREE.MeshStandardMaterial({ color: 0xd9a441, side: THREE.DoubleSide, roughness: 0.45 }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.set(x, 0.09, z - 0.58)
    ctx.content.add(ring)

    const bet = summary.find((s) => s.playerId === p.id)?.totalBet ?? 0
    const stacks = Math.min(5, Math.max(0, Math.ceil(bet / 40)))
    for (let s = 0; s < stacks; s++) {
      const chip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.08, 22),
        new THREE.MeshStandardMaterial({ color: chipColors[idx % chipColors.length], roughness: 0.35, metalness: 0.35 }),
      )
      chip.position.set(x, 0.13 + s * 0.085, z - 0.58)
      chip.castShadow = true
      ctx.content.add(chip)
    }

    const c1 = new THREE.Mesh(cardGeo, backMat)
    c1.scale.set(0.68, 1, 0.68)
    c1.position.set(x - 0.16, 0.11, z + 0.16)
    c1.rotation.y = -0.14
    c1.castShadow = true
    const c2 = new THREE.Mesh(cardGeo, backMat)
    c2.scale.set(0.68, 1, 0.68)
    c2.position.set(x + 0.16, 0.13, z + 0.2)
    c2.rotation.y = 0.14
    c2.castShadow = true
    ctx.content.add(c1, c2)
  })
}

export default function Make21HostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const data = game.data as {
    stage: 'betting' | 'acting' | 'round-ended'
    round: number; totalRounds: number
    dealerVisible: PlayingCard[]; dealerHiddenCount: number; dealerTotal: number | null
    chips: Record<string, number>; activePlayerIndex: number; notice: string | null
    summary: Array<{
      playerId: string; totalBet: number; statuses: string[]
      revealedHands: Array<{ cards: PlayingCard[]; total: number; bet: number; outcome?: string }> | null
    }>
  }
  const active = game.players[data.activePlayerIndex]
  const winner = game.players.find((p) => p.id === game.winnerId)
  const update = useCallback((ctx: SceneContext) => {
    buildBlackjackTable(ctx, data.dealerVisible, data.dealerHiddenCount, game.players, data.summary)
  }, [data.dealerVisible, data.dealerHiddenCount, game.players, data.summary])

  const tick = useCallback((ctx: SceneContext, _dt: number, elapsed: number) => {
    for (const obj of ctx.content.children) {
      if (obj.userData.slideIn) {
        obj.position.y = 0.12 + Math.sin(elapsed * 2.2) * 0.015
      }
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Make 21 Blackjack table">
      <div className="generic-game-header">
        <h2>Make 21 · Blackjack (play money)</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} finishes on top with ${data.chips[winner.id]} chips!` : 'Match finished — tied at the top!'
            : data.stage === 'betting'
              ? `Round ${data.round} of ${data.totalRounds} · Place bets on your phones`
              : data.stage === 'round-ended'
                ? `Round ${data.round} settled`
                : `Round ${data.round} of ${data.totalRounds} · ${active?.name ?? 'Player'}'s turn`}
        </p>
      </div>
      <div className="bj-dealer-strip">
        <strong>Dealer:</strong>
        {data.dealerVisible.map((c) => <span key={c.id} className="bj-mini-card">{formatCard(c)}</span>)}
        {data.dealerHiddenCount > 0 ? <span className="bj-mini-card hidden" aria-label="Hidden hole card">?</span> : null}
        {data.dealerTotal !== null ? <span className="bj-total">({data.dealerTotal})</span> : null}
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => {
          const sum = data.summary.find((s) => s.playerId === p.id)
          return (
            <div key={p.id} className={`generic-score-chip${data.stage === 'acting' && data.activePlayerIndex === idx ? ' active' : ''}`}>
              <span>{p.name}</span>
              <strong>{data.chips[p.id] ?? 0} chips</strong>
              {sum?.revealedHands ? (
                <small>
                  {sum.revealedHands.map((h) => `${h.cards.map(formatCard).join(' ')} (${h.total}) ${h.outcome ?? ''}`).join(' | ')}
                </small>
              ) : (
                <small>{sum?.totalBet ? `Bet ${sum.totalBet}` : 'Waiting'}</small>
              )}
            </div>
          )
        })}
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {fallback ? null : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Blackjack casino tabletop"
          tableRadius={5.4}
          cameraPos={[0, 7.1, 5.8]}
          onUpdate={update}
          onTick={tick}
          updateKey={game.version}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
