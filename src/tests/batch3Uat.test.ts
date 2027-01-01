import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { isGenericPrivateState, isGenericPublicState, type GamePlayer } from '../games/adapter'
import { gameAdapters } from '../games/adapters'
import { games, type GameSettings } from '../games/registry'
import { battleshipsModule } from '../games/battleships/logic'
import BattleshipsHostView from '../games/battleships/HostView'
import BattleshipsPhoneView from '../games/battleships/PhoneView'
import { bluffCheatModule } from '../games/bluff-cheat/logic'
import BluffCheatHostView from '../games/bluff-cheat/HostView'
import BluffCheatPhoneView from '../games/bluff-cheat/PhoneView'
import { categoryCrunchModule } from '../games/category-crunch/logic'
import CategoryCrunchHostView from '../games/category-crunch/HostView'
import CategoryCrunchPhoneView from '../games/category-crunch/PhoneView'
import { dotsAndBoxesModule } from '../games/dots-and-boxes/logic'
import DotsAndBoxesHostView from '../games/dots-and-boxes/HostView'
import DotsAndBoxesPhoneView from '../games/dots-and-boxes/PhoneView'
import { memoryMatchModule } from '../games/memory-match/logic'
import MemoryHostView from '../games/memory-match/HostView'
import MemoryPhoneView from '../games/memory-match/PhoneView'
import { passThePoisonModule } from '../games/pass-the-poison/logic'
import PassThePoisonHostView from '../games/pass-the-poison/HostView'
import PassThePoisonPhoneView from '../games/pass-the-poison/PhoneView'
import { snapModule } from '../games/snap/logic'
import SnapHostView from '../games/snap/HostView'
import SnapPhoneView from '../games/snap/PhoneView'

const makePlayers = (count: number): GamePlayer[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    color: ['#0ea5e9', '#f43f5e', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'][i % 6]!,
    avatarId: `a${i + 1}`,
    connected: true,
  }))

const defaultsFor = (gameId: string): GameSettings => {
  const entry = games.find((g) => g.id === gameId)
  if (!entry) return {}
  const out: GameSettings = {}
  for (const s of entry.settings) {
    out[s.key] = s.default
  }
  return out
}

describe('batch-3 full UAT simulations', () => {
  it('category-crunch: full 3-round match, draw path, privacy, rebind, connection, clock', () => {
    const players = makePlayers(3)
    let s = categoryCrunchModule.createState('cc-uat', players, { rounds: '3', roundSeconds: '15', kidsMode: true }, 1000)

    // Listed words keep this match clear of the host review.
    s = { ...s, prompts: s.prompts.map(() => ({ category: 'Animals', letter: 'C', kidSafe: true })) }

    // Privacy: answers hidden during answering
    s = categoryCrunchModule.dispatch(s, 'p1', { type: 'submit', answer: 'cat' }, 1100).state
    let pub = categoryCrunchModule.publicSnapshot(s)
    expect(pub.data.reveal).toBeNull()
    expect(pub.data.lastPoints).toBeNull()
    expect(pub.data.answeredIds).toEqual(['p1'])

    // Connection toggle + rebind mid-round
    s = categoryCrunchModule.setConnection(s, 'p2', false, 1200)
    expect(s.players.find((p) => p.id === 'p2')?.connected).toBe(false)
    s = categoryCrunchModule.rebindPlayer(s, 'p1', 'p1-new')
    expect(s.answers['p1-new']).toBe('cat')
    expect(s.answers.p1).toBeUndefined()

    // Round 1 ends via timeout -> p1-new gets 10, others get 0
    const r1End = categoryCrunchModule.advanceClock(s, 16_001)
    expect(r1End.changed).toBe(true)
    s = r1End.state
    expect(s.stage).toBe('reveal')
    expect(s.scores['p1-new']).toBe(10)
    pub = categoryCrunchModule.publicSnapshot(s)
    expect(pub.data.reveal).toEqual({ 'p1-new': 'cat' })

    // Round 2 via next-round action; everyone submits duplicate -> 0 pts
    s = categoryCrunchModule.dispatch(s, 'p2', { type: 'next-round' }, 17_000).state
    s = categoryCrunchModule.dispatch(s, 'p1-new', { type: 'submit', answer: 'cow' }, 17_100).state
    s = categoryCrunchModule.dispatch(s, 'p2', { type: 'submit', answer: 'COW' }, 17_200).state
    s = categoryCrunchModule.dispatch(s, 'p3', { type: 'submit', answer: 'cow' }, 17_300).state
    expect(s.stage).toBe('reveal')
    expect(s.scores['p1-new']).toBe(10)
    expect(s.scores.p2).toBe(0)

    // Round 3 via clock auto-advance; p2 scores unique, p1-new & p3 duplicate -> tie for 1st (p1-new & p2 at 10)
    s = categoryCrunchModule.advanceClock(s, (s.turnDeadline ?? 0) + 1).state
    s = categoryCrunchModule.dispatch(s, 'p1-new', { type: 'submit', answer: 'crab' }, 40_000).state
    s = categoryCrunchModule.dispatch(s, 'p3', { type: 'submit', answer: 'crab' }, 40_100).state
    s = categoryCrunchModule.dispatch(s, 'p2', { type: 'submit', answer: 'camel' }, 40_200).state
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBeNull() // draw between p1-new and p2
    const placements = categoryCrunchModule.getPlacements(s)
    expect(placements.map((p) => [p.playerId, p.placement, p.points])).toEqual([
      ['p1-new', 1, 10],
      ['p2', 1, 10],
      ['p3', 3, 0],
    ])
    // Post-finish rejection
    expect(categoryCrunchModule.dispatch(s, 'p2', { type: 'next-round' }, 50_000).status).toBe('rejected')
  })

  it('memory-match: full 12-card match, zero phantom points on miss, tie via timeout, privacy', () => {
    const players = makePlayers(2)
    let s = memoryMatchModule.createState('mm-uat', players, { deck: 'shapes', boardSize: '12', roundSeconds: '60' }, 0)

    // Find a mismatching pair for p1 and verify score remains 0 (no 0 -> 99 jump)
    const firstId = s.layout[0]!.id
    const missIdx = s.layout.findIndex((c, i) => i > 0 && c.id !== firstId)
    s = memoryMatchModule.dispatch(s, 'p1', { type: 'flip', index: 0 }, 10).state
    s = memoryMatchModule.dispatch(s, 'p1', { type: 'flip', index: missIdx }, 20).state
    expect(s.boards.p1?.pairsFound).toBe(0)
    expect(s.boards.p1?.moves).toBe(1)
    expect(s.boards.p1?.score).toBe(0)

    // Private isolation: p2 sees all hidden cards
    const p2Priv = memoryMatchModule.privateSnapshot(s, 'p2')!
    expect((p2Priv.data.cards as Array<{ revealed: boolean }>).every((c) => !c.revealed)).toBe(true)

    // Rebind + connection
    s = memoryMatchModule.setConnection(s, 'p2', false, 25)
    s = memoryMatchModule.rebindPlayer(s, 'p1', 'p1-new')
    expect(s.boards['p1-new']?.moves).toBe(1)

    // Timeout tie when both have 0 pairs found
    const timed = memoryMatchModule.advanceClock(s, 60_001)
    expect(timed.changed).toBe(true)
    expect(timed.state.phase).toBe('finished')
    expect(timed.state.winnerId).toBeNull()

    // Full completion match
    let f = memoryMatchModule.createState('mm-full', players, { deck: 'animals', boardSize: '12', roundSeconds: '120' }, 0)
    const byId = new Map<string, number[]>()
    f.layout.forEach((c, idx) => {
      const arr = byId.get(c.id) ?? []
      arr.push(idx)
      byId.set(c.id, arr)
    })
    for (const pair of byId.values()) {
      f = memoryMatchModule.dispatch(f, 'p1', { type: 'flip', index: pair[0]! }, 100).state
      f = memoryMatchModule.dispatch(f, 'p1', { type: 'flip', index: pair[1]! }, 110).state
    }
    expect(f.boards.p1?.completed).toBe(true)
    expect(f.phase).toBe('playing') // p2 still playing
    for (const pair of byId.values()) {
      f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: pair[0]! }, 200).state
      f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: pair[1]! }, 210).state
    }
    expect(f.phase).toBe('finished')
    expect(f.winnerId).toBeNull() // both cleared all 6 pairs in 6 moves -> draw
  })

  it('memory-match: full completion winner when one player uses fewer moves', () => {
    const players = makePlayers(2)
    let f = memoryMatchModule.createState('mm-win', players, { deck: 'animals', boardSize: '12', roundSeconds: '120' }, 0)
    const byId = new Map<string, number[]>()
    f.layout.forEach((c, idx) => {
      const arr = byId.get(c.id) ?? []
      arr.push(idx)
      byId.set(c.id, arr)
    })
    // p2 wastes 1 mismatch move first
    const ids = Array.from(byId.keys())
    f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: byId.get(ids[0]!)![0]! }, 50).state
    f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: byId.get(ids[1]!)![0]! }, 60).state
    for (const pair of byId.values()) {
      f = memoryMatchModule.dispatch(f, 'p1', { type: 'flip', index: pair[0]! }, 100).state
      f = memoryMatchModule.dispatch(f, 'p1', { type: 'flip', index: pair[1]! }, 110).state
      f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: pair[0]! }, 120).state
      f = memoryMatchModule.dispatch(f, 'p2', { type: 'flip', index: pair[1]! }, 130).state
    }
    expect(f.phase).toBe('finished')
    expect(f.winnerId).toBe('p1')
    const pl = memoryMatchModule.getPlacements(f)
    expect(pl[0]?.playerId).toBe('p1')
    expect(pl[0]?.placement).toBe(1)
    expect(pl[1]?.placement).toBe(2)
  })

  it('dots-and-boxes: full 3x3 match to completion with rebind and placements', () => {
    const players = makePlayers(2)
    let s = dotsAndBoxesModule.createState('dab-uat', players, { gridSize: '3', turnSeconds: '30' }, 0)
    const edges: Array<{ o: 'h' | 'v'; r: number; c: number }> = []
    for (let r = 0; r <= 3; r++) for (let c = 0; c < 3; c++) edges.push({ o: 'h', r, c })
    for (let r = 0; r < 3; r++) for (let c = 0; c <= 3; c++) edges.push({ o: 'v', r, c })

    let rebound = false
    for (let i = 0; i < edges.length && s.phase === 'playing'; i++) {
      const e = edges[i]!
      const actor = s.players[s.current]!.id
      const res = dotsAndBoxesModule.dispatch(s, actor, { type: 'edge', ...e }, i * 100)
      expect(res.status).toBe('accepted')
      s = res.state
      if (!rebound && i === 10) {
        s = dotsAndBoxesModule.setConnection(s, 'p2', false, 1100)
        s = dotsAndBoxesModule.rebindPlayer(s, 'p2', 'p2-rebound')
        rebound = true
      }
    }
    expect(s.phase).toBe('finished')
    expect(Object.keys(s.boxes)).toHaveLength(9)
    const totalScore = Object.values(s.scores).reduce((a, b) => a + b, 0)
    expect(totalScore).toBe(9)
    const pl = dotsAndBoxesModule.getPlacements(s)
    expect(pl).toHaveLength(2)
    expect(pl[0]!.points + pl[1]!.points).toBe(9)
    expect(s.winnerId).toBe(pl[0]!.points > pl[1]!.points ? pl[0]!.playerId : null)
  })

  it('snap: full 52-card deck completion, missed snap window, rebind, placements', () => {
    const players = makePlayers(2)
    let s = snapModule.createState('snap-uat', players, { dealSpeed: 'fast' }, 0)
    let now = 0
    let snappedCount = 0
    let missedCount = 0
    for (let step = 0; step < 200 && s.phase === 'playing'; step++) {
      if (s.snapWindowOpen && s.snapDeadline !== null) {
        if (missedCount === 0) {
          const miss = snapModule.advanceClock(s, s.snapDeadline + 1)
          expect(miss.changed).toBe(true)
          s = miss.state
          missedCount++
        } else {
          const snapActor = s.players[snappedCount % s.players.length]!.id
          const hit = snapModule.dispatch(s, snapActor, { type: 'snap' }, now)
          expect(hit.status).toBe('accepted')
          s = hit.state
          snappedCount++
          if (snappedCount === 1) {
            s = snapModule.setConnection(s, 'p1', false, now)
            s = snapModule.rebindPlayer(s, 'p1', 'p1-rebound')
          }
        }
      } else {
        now = (s.nextDealAt ?? now + 1000) + 1
        const dealt = snapModule.advanceClock(s, now)
        expect(dealt.changed).toBe(true)
        s = dealt.state
      }
    }
    expect(s.phase).toBe('finished')
    expect(s.deck).toHaveLength(0)
    const pl = snapModule.getPlacements(s)
    expect(pl).toHaveLength(2)
    expect(s.winnerId).toBe(pl[0]!.points > pl[1]!.points ? pl[0]!.playerId : null)
  })

  it('pass-the-poison: full 3-player elimination match, privacy, rebind', () => {
    const players = makePlayers(3)
    let s = passThePoisonModule.createState('ptp-uat', players, {}, 0)
    expect(passThePoisonModule.advanceClock(s, 999_999).changed).toBe(false)

    // Rebind p3 early
    s = passThePoisonModule.setConnection(s, 'p3', false, 1)
    s = passThePoisonModule.rebindPlayer(s, 'p3', 'p3-rebound')
    expect(s.lives['p3-rebound']).toBe(3)

    // Play rounds until only 1 survivor remains
    let guard = 0
    while (s.phase === 'playing' && guard++ < 30) {
      const holder = s.players[s.holderIndex]!.id
      const target = s.players.find((p) => p.id !== holder && !s.eliminated.includes(p.id))!.id
      s = passThePoisonModule.dispatch(s, holder, { type: 'set-cup', choice: 'pass', targetId: target }, guard * 10).state
      // Verify privacy during choose-accept
      const pub = passThePoisonModule.publicSnapshot(s)
      expect(pub.data.poisonedChoice).toBeUndefined()
      expect(passThePoisonModule.privateSnapshot(s, holder)?.data.secretChoice).toBe('pass')
      expect(passThePoisonModule.privateSnapshot(s, target)?.data.secretChoice).toBeNull()
      s = passThePoisonModule.dispatch(s, target, { type: 'respond', decision: 'accept' }, guard * 10 + 5).state
    }
    expect(s.phase).toBe('finished')
    expect(s.winnerId).not.toBeNull()
    expect(s.eliminated).toHaveLength(2)
    const pl = passThePoisonModule.getPlacements(s)
    expect(pl[0]?.playerId).toBe(s.winnerId)
    expect(pl[0]?.placement).toBe(1)
  })

  it('battleships: full 2-player sinking victory, 3-player timeout skip, privacy, rebind', () => {
    const players = makePlayers(2)
    let s = battleshipsModule.createState('bs-uat', players, { fleetPreset: 'fast', turnSeconds: '30' }, 0)
    s = battleshipsModule.advanceClock(s, s.turnDeadline!).state
    // p1 sinks every cell of p2's fleet using bonus shots
    for (const ck of [...s.fleets.p2!.ships]) {
      const [r, c] = ck.split(',').map(Number)
      const res = battleshipsModule.dispatch(s, 'p1', { type: 'fire', targetId: 'p2', r, c }, 100)
      expect(res.status).toBe('accepted')
      s = res.state
    }
    expect(s.phase).toBe('finished')
    expect(s.winnerId).toBe('p1')
    expect(battleshipsModule.getPlacements(s)[0]?.playerId).toBe('p1')

    // 3-player timeout & rebind check
    let s3 = battleshipsModule.createState('bs-3p', makePlayers(3), { fleetPreset: 'fast', turnSeconds: '30' }, 0)
    s3 = battleshipsModule.advanceClock(s3, s3.turnDeadline!).state
    s3 = battleshipsModule.setConnection(s3, 'p2', false, 10)
    s3 = battleshipsModule.rebindPlayer(s3, 'p2', 'p2-rebound')
    const pub = battleshipsModule.publicSnapshot(s3)
    expect((pub.data.publicFleets as Record<string, Record<string, unknown>>)['p2-rebound']?.ships).toBeUndefined()
    const priv = battleshipsModule.privateSnapshot(s3, 'p2-rebound')!
    expect((priv.data.ownShips as string[]).length).toBe(7)
    const timed = battleshipsModule.advanceClock(s3, s3.turnDeadline! + 1)
    expect(timed.changed).toBe(true)
    expect(timed.state.current).toBe(1)
  })

  it('bluff-cheat: full match win via unchallenged empty hand, caught bluff, privacy, rebind', () => {
    const players = makePlayers(2)
    let s = bluffCheatModule.createState('bc-uat', players, {}, 0)
    // Reduce p1 to 1 card so we can test both caught bluff and unchallenged win cleanly
    const oneAce = { id: 'A♠-test', rank: 'A', suit: '♠' as const, color: 'black' as const }
    const oneKing = { id: 'K♥-test', rank: 'K', suit: '♥' as const, color: 'red' as const }
    s = {
      ...s,
      hands: {
        p1: [oneKing],
        p2: [oneAce],
      },
      rankIndex: 0, // declare A
      current: 0,
    }
    // p1 lies with K as A, p2 catches bluff -> p1 takes card back
    s = bluffCheatModule.dispatch(s, 'p1', { type: 'play', cardIds: [oneKing.id] }, 100).state
    const pub = bluffCheatModule.publicSnapshot(s)
    expect((pub.data.lastPlay as Record<string, unknown>)?.cards).toBeUndefined()
    expect(bluffCheatModule.privateSnapshot(s, 'p2')?.data.hand).toEqual([oneAce])
    s = bluffCheatModule.dispatch(s, 'p2', { type: 'bluff' }, 200).state
    expect(s.phase).toBe('playing')
    expect(s.hands.p1).toHaveLength(1)

    // Rebind + connection toggle
    s = bluffCheatModule.setConnection(s, 'p2', false, 210)
    s = bluffCheatModule.rebindPlayer(s, 'p2', 'p2-rebound')
    expect(s.hands['p2-rebound']).toEqual([oneAce])

    // p2-rebound plays last card (unchallenged) -> clock expires -> p2-rebound wins!
    s = bluffCheatModule.dispatch(s, 'p2-rebound', { type: 'play', cardIds: [oneAce.id] }, 300).state
    const win = bluffCheatModule.advanceClock(s, (s.bluffDeadline ?? 0) + 1)
    expect(win.changed).toBe(true)
    expect(win.state.phase).toBe('finished')
    expect(win.state.winnerId).toBe('p2-rebound')
    expect(bluffCheatModule.getPlacements(win.state)[0]?.playerId).toBe('p2-rebound')
  })
})

describe('batch-3 HostView & PhoneView SSR smoke checks', () => {
  const players = makePlayers(2)

  it('renders every batch-3 HostView and PhoneView cleanly with active and disabled states', () => {
    const cases = [
      { mod: categoryCrunchModule, Host: CategoryCrunchHostView, Phone: CategoryCrunchPhoneView, settings: { rounds: '3', roundSeconds: '20' } },
      { mod: memoryMatchModule, Host: MemoryHostView, Phone: MemoryPhoneView, settings: { deck: 'animals', boardSize: '12' } },
      { mod: dotsAndBoxesModule, Host: DotsAndBoxesHostView, Phone: DotsAndBoxesPhoneView, settings: { gridSize: '3' } },
      { mod: snapModule, Host: SnapHostView, Phone: SnapPhoneView, settings: { dealSpeed: 'normal' } },
      { mod: passThePoisonModule, Host: PassThePoisonHostView, Phone: PassThePoisonPhoneView, settings: {} },
      { mod: battleshipsModule, Host: BattleshipsHostView, Phone: BattleshipsPhoneView, settings: { fleetPreset: 'fast' } },
      { mod: bluffCheatModule, Host: BluffCheatHostView, Phone: BluffCheatPhoneView, settings: {} },
    ] as const

    for (const c of cases) {
      const state = c.mod.createState(`ssr-${c.mod.id}`, players, c.settings, 0)
      const pub = c.mod.publicSnapshot(state as never)
      const priv = c.mod.privateSnapshot(state as never, 'p1')
      const hostHtml = renderToStaticMarkup(createElement(c.Host, { game: pub }))
      expect(hostHtml.length).toBeGreaterThan(20)

      const phoneProps = { game: pub, privateState: priv, playerId: 'p1', disabled: false, onAction: () => {} }
      const phoneHtml = renderToStaticMarkup(createElement(c.Phone as never, phoneProps as never))
      expect(phoneHtml.length).toBeGreaterThan(20)

      const disabledHtml = renderToStaticMarkup(createElement(c.Phone as never, { ...phoneProps, disabled: true } as never))
      expect(disabledHtml.length).toBeGreaterThan(20)

      // No crash when privateState is null
      const nullPrivHtml = renderToStaticMarkup(createElement(c.Phone as never, { ...phoneProps, privateState: null } as never))
      expect(nullPrivHtml.length).toBeGreaterThan(20)
    }
  })
})

describe('all 27 playable games registry & adapter smoke check', () => {
  it('verifies every playable game in registry.ts is registered and passes lifecycle invariants', () => {
    const playable = games.filter((g) => g.status === 'playable')
    expect(playable).toHaveLength(27)

    const adapted = playable.filter((g) => g.id !== 'yuno')
    expect(adapted).toHaveLength(26)

    for (const entry of adapted) {
      const mod = gameAdapters.get(entry.id)
      expect(mod, `missing adapter for ${entry.id}`).toBeDefined()
      const players = makePlayers(Math.max(mod!.minPlayers, 2))
      const settings = defaultsFor(entry.id)
      let state = mod!.createState(`smoke-${entry.id}`, players, settings, 1000)

      const pub = mod!.publicSnapshot(state)
      expect(isGenericPublicState(pub), `${entry.id} publicSnapshot invalid`).toBe(true)
      expect(pub.gameKey).toBe(entry.id)

      const priv = mod!.privateSnapshot(state, players[0]!.id)
      if (mod!.hasPrivateState) {
        expect(isGenericPrivateState(priv), `${entry.id} privateSnapshot invalid`).toBe(true)
      } else {
        expect(priv).toBeNull()
      }

      state = mod!.setConnection(state, players[0]!.id, false, 1010)
      expect(mod!.getPlayers(state).find((p) => p.id === players[0]!.id)?.connected).toBe(false)

      state = mod!.rebindPlayer(state, players[0]!.id, 'rebound-1')
      expect(mod!.getPlayers(state).some((p) => p.id === 'rebound-1')).toBe(true)

      const placements = mod!.getPlacements(state)
      expect(placements).toHaveLength(players.length)

      // Calling advanceClock before deadline should not crash
      const tick = mod!.advanceClock(state, 1020)
      expect(typeof tick.changed).toBe('boolean')
    }
  })
})
