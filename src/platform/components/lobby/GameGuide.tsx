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
      'Start with 7 cards each. Match the active color, number, or symbol, or play a Wild.',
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
      'You must roll the exact number to land on square 100; overshooting leaves you in place.',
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
  'colour-clash': {
    title: 'How to play Colour Clash',
    players: '2–8 players',
    steps: [
      'Read the colour word on screen, ignore what it says, and tap the INK colour.',
      'Rounds 1–3 use 4 colour-blind-safe shapes; rounds 4+ escalate to 6 colours.',
      'Faster right answers earn more points (max 25–100). Wrong taps cost -25 (0 in Kids mode).',
    ],
  },
  'simon-says': {
    title: 'How to play Simon Says',
    players: '2–8 players',
    steps: [
      'Watch the glowing pad pattern play on the TV (starts at 3 pads, grows +1 each round).',
      'Your buttons unlock after playback ends. Repeat the exact sequence and tap Submit.',
      'Score 10 points for every correct pad in your opening run.',
    ],
  },
  'quiz-show': {
    title: 'How to play Quiz Show',
    players: '2–8 players',
    steps: [
      'Pick a trivia pack (General, Pop Culture & Tech, Science & Geography, or Mixed).',
      'Tap the right answer on your phone before time runs out for 100 + speed bonus points.',
    ],
  },
  'word-rush': {
    title: 'How to play Word Rush',
    players: '2–8 players',
    steps: [
      'A category and starting letter appear. Type as many matching words as you can before time expires.',
      'Duplicates cancel out (0 points for everyone who typed it). Each unique word scores +100.',
      'Words on the built-in list count straight away. The host accepts or rejects any other unique word within 60 seconds; words not accepted score nothing.',
    ],
  },
  'fib-finder': {
    title: 'How to play Fib Finder',
    players: '2–8 players',
    steps: [
      'Phase 1: Write a sneaky fake answer (exact matches to the real answer are rejected).',
      'Phase 2: Vote for the real answer among everyone’s shuffled fibs (no voting your own).',
      'Score +10 for finding the truth, plus +10 for every player fooled by your fib.',
    ],
  },
  'bomb-pass': {
    title: 'How to play Bomb Pass',
    players: '2–8 players',
    steps: [
      'If you hold the bomb, complete the 3-tap defuse combo to unlock Pass.',
      'Tap any surviving player to throw the bomb before the hidden fuse explodes.',
      'Last survivor standing wins!',
    ],
  },
  'hot-potato-meteor': {
    title: 'How to play Hot Potato Meteor',
    players: '2–8 players',
    steps: [
      'Solve the quick 3-choice mini-prompt to fling the glowing meteor Left or Right.',
      'Heat and spin speed escalate after every impact. Last survivor wins!',
    ],
  },
  'category-crunch': {
    title: 'How to play Category Crunch',
    players: '2–8 players',
    steps: [
      'One category and starting letter appear. Submit a single unique word that starts with that letter.',
      'Matching words cancel out (0 points). Every unique answer scores +10 points!',
      'Answers on the built-in list count straight away. The host accepts or rejects any other unique answer within 60 seconds; answers not accepted score nothing.',
    ],
  },
  'memory-match': {
    title: 'How to play Memory Match',
    players: '1–6 players',
    steps: [
      'Everyone races on the same shuffled card layout from their own phone.',
      'Flip two cards to match pairs. Score 100 per pair, +500 for clearing the board, plus a move efficiency bonus.',
    ],
  },
  'dots-and-boxes': {
    title: 'How to play Dots and Boxes',
    players: '2–4 players',
    steps: [
      'Take turns drawing one line between adjacent dots on a 3×3, 4×4, or 5×5 box grid.',
      'Completing a box claims it for 1 point and grants an extra turn immediately.',
      'Optional turn timer auto-draws a random open edge if time expires. Most boxes wins!',
    ],
  },
  snap: {
    title: 'How to play Snap!',
    players: '2–8 players',
    steps: [
      'Cards auto-deal from a 52-card deck onto the center pile.',
      'When two consecutive cards share the same rank, hit SNAP! within 2.2 seconds to claim the whole pile.',
      'No penalty for false snaps. Most claimed cards when the deck runs out wins!',
    ],
  },
  'pass-the-poison': {
    title: 'How to play Pass the Poison',
    players: '2–8 players',
    steps: [
      'Everyone starts with 3 lives. The holder picks a player, then secretly gives them the poison or a safe cup.',
      'That player drinks it, or swaps the two cups.',
      'Whoever drinks poison loses 1 life. Last survivor standing wins!',
    ],
  },
  battleships: {
    title: 'How to play Battleships',
    players: '2–6 players',
    steps: [
      'Each captain places a secret fleet on a 7×7 grid, or places it randomly. After 60 seconds it is placed for you.',
      'Fire at opponent grids on your turn. Every HIT grants an immediate bonus shot!',
      'Last fleet afloat wins 100 pts; non-winners score 10 pts per intact ship cell.',
    ],
  },
  'bluff-cheat': {
    title: 'How to play Bluff / Cheat',
    players: '2–8 players',
    steps: [
      'Play 1–4 cards face down claiming the rotating target rank (A → 2 → … → K).',
      'Opponents have 6 seconds to call BLUFF! If caught lying, the player takes the pile; if wrong, the caller takes it.',
      'First player to empty their hand and survive the final bluff call wins!',
    ],
  },
  'sneak-peek': {
    title: 'How to play Sneak Peek',
    players: '2–8 players',
    steps: [
      'You get 4 face-down cards and may look at your bottom two once. Lowest total wins.',
      'On your turn, draw and then swap or discard, or take the top discard in place of one of your cards.',
      'Discard a drawn 7/8 to peek at your card, 9/10 at another’s, J/Q to swap blind, K to look and swap.',
      'Call “last round” instead of drawing; everyone else gets one more turn. Not the single lowest? Add 10.',
      'Card values: Joker 0, Ace 1, numbers as shown, J/Q/K 10.',
    ],
  },
  'bomb-defuse': {
    title: 'How to play Bomb Defuse',
    players: '2–8 players, one team',
    steps: [
      'One player is the defuser and sees the bomb. Everyone else holds pages of the manual.',
      'Talk it through: describe the bomb, and read out the rule that fits. Do not show your screens.',
      'Solve every module before the timer runs out. A third mistake sets the bomb off.',
      'The defuser changes for each bomb. Defuse more than half of the bombs to win.',
    ],
  },
  'mini-golf-showdown': {
    title: 'How to play Mini-Golf Showdown',
    players: '2–8 players',
    steps: [
      'Take turns. On your phone, aim and set the power, then hit the ball. You have 30 seconds.',
      'Walls and bumpers bounce the ball and sand slows it. Water costs a penalty stroke and you shoot again from the same spot.',
      'Running out of time costs a stroke. A hole ends for you after 8 strokes.',
      'The fewest total strokes wins.',
    ],
  },
  'bumper-blobs': {
    title: 'How to play Bumper Blobs',
    players: '2–8 players',
    steps: [
      'Aim your blob and set the power in secret. You have 15 seconds. No choice means you stay still.',
      'Everyone launches at once. Blobs knocked off the platform are out, and the platform shrinks after every turn.',
      'When you are out you can still nudge a living blob each turn.',
      'Each round scores 1 point for every blob you outlast, plus 2 for the last survivors. The most points wins.',
    ],
  },
  'doodle-dash': {
    title: 'How to play Doodle Dash',
    players: '3–8 players',
    steps: [
      'Take turns as the artist. Pick 1 of 3 words within 10 seconds, then draw it on your phone without letters or numbers.',
      'Everyone else types guesses. Spelling must match; spaces, capitals and punctuation do not matter. You are told privately if you are one letter off.',
      'The word length is shown, and one letter appears at half time.',
      'Faster correct guesses score more. The artist scores the average of what the guessers earned. The most points wins.',
    ],
  },
  'shape-and-guess': {
    title: 'How to play Shape & Guess',
    players: '3–8 players',
    steps: [
      'Take turns as the artist. Pick 1 of 3 words within 10 seconds, then build it from 3D shapes without letters or numbers.',
      'Choose a shape, size and colour, set the height, then tap the floor plan to place it. You can use up to 40 shapes.',
      'Everyone else types guesses. Spelling must match; you are told privately if you are one letter off.',
      'Faster correct guesses score more. The artist scores the average of what the guessers earned. The most points wins.',
    ],
  },
  tambola: {
    title: 'How to play Tambola',
    players: '2–10 players',
    steps: [
      'Choose 1–3 private tickets. Tap called numbers to mark them, or use automatic marking.',
      'Claim Early Five, Four Corners, a line or Full House from one ticket. Valid claims stay open for 5 seconds and matching claims share points.',
      'A wrong claim waits for two numbers. Finish the last Full House; highest points wins. Points only, never money.',
    ],
  },
  'city-maharaja': {
    title: 'How to play City Maharaja',
    players: '2–6 players · Pretend money only',
    steps: [
      'Start with ₹1,20,000. Roll two dice, buy cities and transports, or pay rent and bills when you land on them.',
      'Own a full city set to build a Chai Stall, Dhaba and Haveli. Build evenly, sell evenly, or trade on your turn.',
      'If you cannot pay, you have 60 seconds to sell. The host then sells cheapest assets first; if you still cannot pay, you are out.',
      'After the chosen rounds, money plus owned places and standing buildings is your wealth. The richest player is City Maharaja.',
    ],
  },
}

function Steps({ guide }: { guide: GuideContent }) {
  return <ol className="guide-steps">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
}

/** The same rules as the pop-up, shown in the page beside the game list. */
export function HowToPlay({ gameId }: { gameId: string | null }) {
  const guide = gameId ? GUIDES[gameId] : undefined
  return (
    <section className="how-to-play" aria-label="How to play">
      {guide ? <>
        <h3>{guide.title}</h3>
        <p>{guide.players}</p>
        <Steps guide={guide} />
      </> : <>
        <h3>How to play</h3>
        <p>Choose a game to see how it is played.</p>
      </>}
    </section>
  )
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
    <dialog
      ref={dialog}
      className="guide-dialog"
      aria-labelledby={`guide-title-${gameId}`}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close()
      }}
    >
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
      <Steps guide={guide} />
    </dialog>
  </>
}
