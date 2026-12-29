import { useRef } from 'react'
import { BookOpen, X } from 'lucide-react'

type GuideContent = {
  title: string
  players: string
  steps: string[]
}

const GUIDES: Record<string, GuideContent> = {
  yuno: {
    title: 'How to play yUno',
    players: '2–10 players',
    steps: [
      'Start with 7 cards each. Match the active color, number, or symbol — or play a Wild.',
      'Action cards: Skip misses a turn, Reverse flips direction, Draw Two adds 2 cards.',
      'Wild Draw Four: A correct challenge makes the player who played it draw four; an incorrect challenge makes the challenger draw six.',
      'Call Last Card with 1 card left before the next player moves, or others can Catch you for +2.',
      'Formats: Classic 500 (multi-round), Quick game (1 round), or Full podium (continuous to last).',
    ],
  },
  'noughts-and-crosses': {
    title: 'How to play Noughts and Crosses',
    players: '2 players',
    steps: [
      'Player 1 is X and Player 2 is O. Take turns claiming any empty square on the 3×3 board.',
      'Line up three of your marks horizontally, vertically, or diagonally to win the round.',
      'Best of 1 (default), Best of 3, or Best of 5 series available in the lobby.',
      'If the board fills with no line, the round ends in a draw.',
    ],
  },
  'four-in-a-row': {
    title: 'How to play Four in a Row',
    players: '2 players',
    steps: [
      'Take turns dropping a disc into one of seven columns on the 7×6 rack.',
      'Discs fall to the lowest open slot in that column.',
      'Connect four discs horizontally, vertically, or diagonally to win the round.',
      'Best of 1 (default), Best of 3, or Best of 5 series with optional turn timer.',
    ],
  },
  'snakes-and-ladders': {
    title: 'How to play Snakes and Ladders',
    players: '2–6 players',
    steps: [
      'Everyone starts on square 1 and takes turns rolling one die.',
      'Landing at the bottom of a ladder climbs straight up; a snake head slides down.',
      'Pick from 3 preset boards in the lobby: Classic 10×10, Turbo Climbers, or Snake Gauntlet.',
      'You must roll the exact number to land on square 100 — overshooting leaves you in place.',
    ],
  },
  'make-21': {
    title: 'How to play Make 21 (Blackjack)',
    players: '2–6 players · Play money only',
    steps: [
      'Place your virtual play-money bet (10–200 chips). No real money is used.',
      'Beat the dealer without going over 21. Number cards are face value, J/Q/K = 10, Ace = 1 or 11.',
      'Actions: Hit (draw), Stand (hold), Double Down (double bet, 1 card), Split (matching pairs).',
      'Natural Blackjack (Ace + 10-value on initial 2 cards) pays 3:2. Dealer stands on all 17s.',
      'Push ties return your bet. Highest chip stack after the final round wins.',
    ],
  },
  'ludo-blitz': {
    title: 'How to play Ludo Blitz',
    players: '2–4 players',
    steps: [
      'Choose Blitz (2 tokens, fast) or Classic (4 tokens) and First to finish or Full podium.',
      'Roll a 6 to move a token out of the yard. Gain a bonus turn on a 6, capture, or reaching Home.',
      'Three consecutive 6s forfeit your turn. Safe ★ star tiles and home columns block captures.',
      'No blocking towers allowed. Entering Home requires an exact roll.',
    ],
  },
}

export function GameGuide({ gameId, label = 'Rules' }: { gameId: string; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const guide = GUIDES[gameId]
  if (!guide) return null

  return <>
    <button
      type="button"
      className="button button-secondary game-guide-btn"
      aria-label={`${guide.title}`}
      onClick={(event) => {
        event.stopPropagation()
        dialog.current?.showModal()
      }}
    >
      <BookOpen aria-hidden="true" />{label}
    </button>
    <dialog ref={dialog} className="guide-dialog" aria-labelledby={`guide-title-${gameId}`}>
      <div className="guide-head">
        <div>
          <h2 id={`guide-title-${gameId}`}>{guide.title}</h2>
          <span className="soft-label">{guide.players}</span>
        </div>
        <button
          type="button"
          className="button button-secondary"
          aria-label="Close guide"
          onClick={() => dialog.current?.close()}
        >
          <X aria-hidden="true" />Close
        </button>
      </div>
      <ol className="guide-steps">
        {guide.steps.map((step, idx) => <li key={idx}>{step}</li>)}
      </ol>
    </dialog>
  </>
}
