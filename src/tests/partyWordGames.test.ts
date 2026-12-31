import { describe, expect, it } from 'vitest'
import { findGameAdapter } from '../games/adapters'
import { bombPassModule } from '../games/bomb-pass/logic'
import { colourClashModule, scoreClash } from '../games/colour-clash/logic'
import { FIB_PROMPTS, fibFinderModule } from '../games/fib-finder/logic'
import { meteorModule } from '../games/hot-potato-meteor/logic'
import { quizShowModule } from '../games/quiz-show/logic'
import { QUIZ_QUESTIONS } from '../games/quiz-show/questions'
import { scoreOpeningRun, simonSaysModule } from '../games/simon-says/logic'
import { scoreWordRush, wordRushModule } from '../games/word-rush/logic'
import type { GamePlayer } from '../games/adapter'

const p1: GamePlayer = { id: '00000000-0000-0000-0000-000000000001', name: 'Alice', color: '#d4474d', avatarId: 'fox', connected: true }
const p2: GamePlayer = { id: '00000000-0000-0000-0000-000000000002', name: 'Bob', color: '#0fa695', avatarId: 'owl', connected: true }
const players = [p1, p2]

describe('party & word 7-game batch', () => {
  it('registers all 7 adapters', () => {
    for (const id of ['colour-clash', 'simon-says', 'quiz-show', 'word-rush', 'fib-finder', 'bomb-pass', 'hot-potato-meteor']) {
      expect(findGameAdapter(id)).toBeDefined()
    }
  })

  it('Colour Clash scores speed, wrong penalty and kids mode accurately', () => {
    expect(scoreClash(true, 0, false)).toBe(100)
    expect(scoreClash(true, 10, false)).toBe(70)
    expect(scoreClash(true, 40, false)).toBe(25)
    expect(scoreClash(false, 2, false)).toBe(-25)
    expect(scoreClash(false, 2, true)).toBe(0)
    const s = colourClashModule.createState('cc1', players, { rounds: '5', roundSeconds: '15' }, 0)
    expect(s.prompts[0]?.optionCount).toBe(4)
    expect(s.prompts[3]?.optionCount).toBe(6)
  })

  it('Simon Says scores opening run and advances from playback to input', () => {
    expect(scoreOpeningRun([0, 1, 2, 3], [0, 1, 3, 2])).toBe(2)
    let s = simonSaysModule.createState('ss1', players, { rounds: '3' }, 0)
    expect(s.stage).toBe('playback')
    const adv = simonSaysModule.advanceClock(s, s.playbackEndsAt)
    expect(adv.changed).toBe(true)
    expect(adv.state.stage).toBe('input')
  })

  it('ships well-formed, unrepeated quiz and fib content', () => {
    for (const pack of ['general', 'pop-tech', 'science-geo']) {
      expect(QUIZ_QUESTIONS.filter((q) => q.pack === pack)).toHaveLength(100)
    }
    expect(new Set(QUIZ_QUESTIONS.map((q) => q.id)).size).toBe(300)
    expect(new Set(QUIZ_QUESTIONS.map((q) => q.prompt.toLowerCase())).size).toBe(300)
    for (const q of QUIZ_QUESTIONS) {
      expect(new Set(q.options.map((o) => o.toLowerCase())).size, q.id).toBe(4)
      expect([0, 1, 2, 3], q.id).toContain(q.correctIndex)
    }
    expect(new Set(FIB_PROMPTS.map((p) => p.question.toLowerCase())).size).toBe(100)
    for (const p of FIB_PROMPTS) {
      // A player's fib is capped at 60 characters, so a longer truth would stand out.
      expect(p.truth.length, p.question).toBeLessThanOrEqual(60)
    }
  })

  it('Quiz Show settles cleanly', () => {
    let s = quizShowModule.createState('qs1', players, { pack: 'mixed', rounds: '3', roundSeconds: '20' }, 0)
    const q = s.questions[0]!
    s = quizShowModule.dispatch(s, p1.id, { type: 'answer', choice: q.correctIndex }, 2000).state
    expect(s.scores[p1.id]).toBe(118)
  })

  it('Word Rush cancels duplicates and scores +100 per unique word', () => {
    const scored = scoreWordRush({ [p1.id]: ['Cat', 'Cheetah'], [p2.id]: ['cat', 'Cow'] }, { category: 'Animals', letter: 'C' })
    expect(scored.delta[p1.id]).toBe(100)
    expect(scored.delta[p2.id]).toBe(100)
    const s = wordRushModule.createState('wr1', players, { roundSeconds: '60' }, 0)
    expect(s.roundSeconds).toBe(60)
  })

  it('Fib Finder rejects truth duplicate and self-voting', () => {
    let s = fibFinderModule.createState('ff1', players, { rounds: '3' }, 0)
    const truth = s.prompts[0]!.truth
    expect(fibFinderModule.dispatch(s, p1.id, { type: 'submit-fib', text: truth }, 1).status).toBe('rejected')
    s = fibFinderModule.dispatch(s, p1.id, { type: 'submit-fib', text: 'FakeA' }, 1).state
    s = fibFinderModule.dispatch(s, p2.id, { type: 'submit-fib', text: 'FakeB' }, 2).state
    expect(s.stage).toBe('voting')
    const own = s.choices.find((c) => c.authorId === p1.id)!
    expect(fibFinderModule.dispatch(s, p1.id, { type: 'vote', choiceId: own.id }, 3).status).toBe('rejected')
  })

  it('Bomb Pass requires 3 defuse taps before passing and eliminates on fuse', () => {
    let s = bombPassModule.createState('bp1', players, {}, 0)
    expect(bombPassModule.dispatch(s, p1.id, { type: 'pass', targetId: p2.id }, 1).status).toBe('rejected')
    s = bombPassModule.dispatch(s, p1.id, { type: 'defuse-tap' }, 1).state
    s = bombPassModule.dispatch(s, p1.id, { type: 'defuse-tap' }, 2).state
    s = bombPassModule.dispatch(s, p1.id, { type: 'defuse-tap' }, 3).state
    s = bombPassModule.dispatch(s, p1.id, { type: 'pass', targetId: p2.id }, 4).state
    expect(s.holderId).toBe(p2.id)
    const boom = bombPassModule.advanceClock(s, s.turnDeadline! + 1)
    expect(boom.state.phase).toBe('finished')
    expect(boom.state.winnerId).toBe(p1.id)
  })

  it('Hot Potato Meteor rejects wrong answer and flings on correct answer', () => {
    let s = meteorModule.createState('hp1', players, {}, 0)
    const wrong = (s.prompt.correctIndex + 1) % 3
    expect(meteorModule.dispatch(s, p1.id, { type: 'fling', choice: wrong, dir: 'right' }, 1).status).toBe('rejected')
    s = meteorModule.dispatch(s, p1.id, { type: 'fling', choice: s.prompt.correctIndex, dir: 'right' }, 2).state
    expect(s.holderId).toBe(p2.id)
  })
})
