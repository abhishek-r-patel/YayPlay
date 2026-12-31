import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { ConfettiBurst } from '../../platform/components/ConfettiBurst'
import { TabletopFrame } from '../../platform/components/three/TabletopFrame'
import type { SceneContext } from '../../platform/components/three/TabletopFrame'
import type { GenericPublicState } from '../adapter'
import type { Cell } from './logic'

function useCountdownSeconds(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (deadline === null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [deadline])
  if (deadline === null) return null
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

function buildBoard(ctx: SceneContext, board: Cell[], winningLine: number[] | null, prevBoard: Cell[]) {
  ctx.content.clear()
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.7, metalness: 0.05 })
  const winMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.35, metalness: 0.55, emissive: 0x5c400a })
  const xMat = new THREE.MeshStandardMaterial({ color: 0xd4474d, roughness: 0.36, metalness: 0.16 })
  const oMat = new THREE.MeshStandardMaterial({ color: 0x0fa695, roughness: 0.36, metalness: 0.16 })
  const baseGeo = new THREE.BoxGeometry(1.75, 0.2, 1.75)

  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3)
    const c = i % 3
    const x = (c - 1) * 1.92
    const z = (r - 1) * 1.92
    const isWin = winningLine?.includes(i) ?? false
    const tile = new THREE.Mesh(baseGeo, isWin ? winMat : tileMat)
    tile.position.set(x, 0.1, z)
    tile.receiveShadow = true
    tile.castShadow = true
    if (isWin) tile.userData.pulse = true
    ctx.content.add(tile)

    const cell = board[i]
    const isNew = cell !== null && prevBoard[i] !== cell
    if (cell === 'X') {
      const group = new THREE.Group()
      group.position.set(x, 0.32, z)
      const barGeo = new THREE.BoxGeometry(1.18, 0.26, 0.26)
      const a = new THREE.Mesh(barGeo, xMat)
      a.rotation.y = Math.PI / 4
      a.castShadow = true
      const b = new THREE.Mesh(barGeo, xMat)
      b.rotation.y = -Math.PI / 4
      b.castShadow = true
      group.add(a, b)
      if (isNew) {
        group.scale.set(0.1, 0.1, 0.1)
        group.position.y = 1.6
        group.userData.drop = true
      }
      ctx.content.add(group)
    } else if (cell === 'O') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 16, 36), oMat)
      ring.rotation.x = Math.PI / 2
      ring.position.set(x, 0.32, z)
      ring.castShadow = true
      if (isNew) {
        ring.scale.set(0.1, 0.1, 0.1)
        ring.position.y = 1.6
        ring.userData.drop = true
      }
      ctx.content.add(ring)
    }
  }
}

export default function NoughtsHostView({ game }: { game: GenericPublicState }) {
  const [fallback, setFallback] = useState(false)
  const prevBoardRef = useRef<Cell[]>(Array<Cell>(9).fill(null))
  const data = game.data as {
    bestOf: number; round: number; wins: Record<string, number>
    board: Cell[]; current: number; winningLine: number[] | null
    lastRoundWinnerId: string | 'draw' | null
    roundPauseUntil?: number | null
    notice: string | null
  }
  const roundPauseUntil = data.roundPauseUntil ?? null
  const isPaused = game.phase === 'playing' && roundPauseUntil !== null
  const countdown = useCountdownSeconds(isPaused ? roundPauseUntil : null)
  const current = game.players[data.current]
  const winner = game.players.find((p) => p.id === game.winnerId)
  const roundWinner = data.lastRoundWinnerId && data.lastRoundWinnerId !== 'draw'
    ? game.players.find((p) => p.id === data.lastRoundWinnerId)
    : null

  const update = useCallback((ctx: SceneContext) => {
    buildBoard(ctx, data.board, data.winningLine, prevBoardRef.current)
    prevBoardRef.current = [...data.board]
  }, [data.board, data.winningLine])

  const tick = useCallback((ctx: SceneContext, dt: number, elapsed: number) => {
    const k = Math.min(1, dt * 10)
    for (const obj of ctx.content.children) {
      if (obj.userData.drop) {
        obj.position.y += (0.32 - obj.position.y) * k
        obj.scale.x += (1 - obj.scale.x) * k
        obj.scale.y += (1 - obj.scale.y) * k
        obj.scale.z += (1 - obj.scale.z) * k
      }
      if (obj.userData.pulse) {
        obj.position.y = 0.1 + Math.sin(elapsed * 5) * 0.05
      }
    }
  }, [])

  return (
    <section className="generic-game-host" aria-label="Noughts and Crosses board">
      <ConfettiBurst
        active={isPaused && data.lastRoundWinnerId !== 'draw'}
        kind="spark"
        burstKey={`${game.gameId}-round-${data.round}`}
      />
      <div className="generic-game-header">
        <h2>Noughts and Crosses</h2>
        <p className="generic-status">
          {game.phase === 'finished'
            ? winner ? `${winner.name} wins!` : 'Draw!'
            : isPaused
              ? `Round ${data.round} complete · Round ${data.round + 1} in ${countdown ?? 0}s`
              : `Round ${data.round} of ${data.bestOf} · ${current?.name ?? 'Player'}'s turn (${data.current === 0 ? 'X' : 'O'})`}
        </p>
      </div>
      <div className="generic-scoreboard">
        {game.players.map((p, idx) => (
          <div key={p.id} className={`generic-score-chip${data.current === idx && game.phase === 'playing' && !isPaused ? ' active' : ''}`}>
            <span>{idx === 0 ? 'X' : 'O'} · {p.name}</span>
            <strong>{data.wins[p.id] ?? 0}</strong>
          </div>
        ))}
      </div>
      {isPaused ? (
        <div className="ttt-round-banner" role="status">
          <strong>
            {data.lastRoundWinnerId === 'draw'
              ? `Round ${data.round} was a draw!`
              : `${roundWinner?.name ?? 'Player'} wins Round ${data.round}!`}
          </strong>
          <span className="ttt-round-countdown">Starting Round {data.round + 1} in {countdown ?? 0}s…</span>
        </div>
      ) : data.notice ? (
        <p className="generic-notice" role="status">{data.notice}</p>
      ) : null}
      {fallback ? (
        <div className="ttt-fallback-board" role="grid" aria-label="Noughts and Crosses 3 by 3 board">
          {data.board.map((cell, i) => (
            <div key={i} className={`ttt-fallback-cell${data.winningLine?.includes(i) ? ' win' : ''}${cell ? ` mark-${cell}` : ''}`}>
              {cell ?? ''}
            </div>
          ))}
        </div>
      ) : (
        <TabletopFrame
          className="generic-table-scene"
          ariaLabel="3D Noughts and Crosses tabletop"
          tableRadius={4.6}
          cameraPos={[0, 7.2, 4.6]}
          onUpdate={update}
          onTick={tick}
          updateKey={game.version}
          onFallback={() => setFallback(true)}
        />
      )}
    </section>
  )
}
