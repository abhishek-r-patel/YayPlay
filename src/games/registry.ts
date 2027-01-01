import { GAME_NAME as yunoName } from './yuno/types'

export type GameIcon =
  | 'lightbulb'
  | 'type'
  | 'layout-grid'
  | 'pen-tool'
  | 'palette'
  | 'repeat'
  | 'list-checks'
  | 'scale'
  | 'hash'
  | 'dices'
  | 'circle-dot'
  | 'layers'
  | 'spade'
  | 'target'

export type GameSettingDefinition =
  | {
      key: string
      label: string
      kind: 'select'
      options: ReadonlyArray<{ value: string; label: string }>
      default: string
    }
  | {
      key: string
      label: string
      kind: 'number'
      min: number
      max: number
      step: number
      default: number
    }
  | {
      key: string
      label: string
      kind: 'boolean'
      enabledLabel: string
      default: boolean
      hasSafeContent: boolean
    }

export type GameSettings = Record<string, string | number | boolean>

export type GameEntry = {
  id: string
  name: string
  category: string
  description: string
  icon: GameIcon
  accent: 'teal' | 'pink' | 'green' | 'amber'
  status: 'playable' | 'coming-soon'
  players: string
  duration?: string
  /** Everyone wins or loses together. */
  team?: boolean
  settings: ReadonlyArray<GameSettingDefinition>
}

export const games: GameEntry[] = [
  {
    id: 'quiz-show',
    name: 'Quiz Show',
    category: 'Party',
    description: 'Big-screen trivia where every phone becomes a buzzer.',
    icon: 'lightbulb',
    accent: 'teal',
    status: 'playable',
    players: '2–8',
    duration: '10–20 min',
    settings: [
      { key: 'pack', label: 'Question pack', kind: 'select', default: 'mixed', options: [
        { value: 'mixed', label: 'Mixed (all packs)' },
        { value: 'general', label: 'General' },
        { value: 'pop-tech', label: 'Pop Culture & Tech' },
        { value: 'science-geo', label: 'Science & Geography' },
      ] },
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
      { key: 'roundSeconds', label: 'Seconds per question', kind: 'select', default: '20', options: [
        { value: '15', label: '15 seconds' }, { value: '20', label: '20 seconds' }, { value: '30', label: '30 seconds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe questions only', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'colour-clash',
    name: 'Colour Clash',
    category: 'Party',
    description: 'Read the word, ignore the ink, and tap the colour you see.',
    icon: 'palette',
    accent: 'pink',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
      { key: 'roundSeconds', label: 'Seconds per round', kind: 'select', default: '15', options: [
        { value: '10', label: '10 seconds' }, { value: '15', label: '15 seconds' }, { value: '20', label: '20 seconds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'No wrong-answer penalty', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'simon-says',
    name: 'Simon Says',
    category: 'Party',
    description: 'Repeat a pattern as it grows each round.',
    icon: 'repeat',
    accent: 'amber',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
    ],
  },
  {
    id: 'fib-finder',
    name: 'Fib Finder',
    category: 'Party',
    description: 'Write a convincing fib, then spot the truth.',
    icon: 'scale',
    accent: 'pink',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe prompts only', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'word-rush',
    name: 'Word Rush',
    category: 'Word',
    description: 'One category, one letter, sixty seconds, everyone types.',
    icon: 'type',
    accent: 'pink',
    status: 'playable',
    players: '2–8',
    duration: '10 min',
    settings: [
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
      { key: 'roundSeconds', label: 'Seconds per round', kind: 'select', default: '60', options: [
        { value: '30', label: '30 seconds' }, { value: '45', label: '45 seconds' }, { value: '60', label: '60 seconds' }, { value: '90', label: '90 seconds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe prompts only', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'category-crunch',
    name: 'Category Crunch',
    category: 'Word',
    description: 'Find answers in the same category without matching.',
    icon: 'list-checks',
    accent: 'green',
    status: 'playable',
    players: '2–8',
    duration: '6 min',
    settings: [
      { key: 'rounds', label: 'Rounds', kind: 'select', default: '5', options: [
        { value: '3', label: '3 rounds' }, { value: '5', label: '5 rounds' }, { value: '7', label: '7 rounds' }, { value: '10', label: '10 rounds' },
      ] },
      { key: 'roundSeconds', label: 'Seconds per round', kind: 'select', default: '20', options: [
        { value: '15', label: '15 seconds' }, { value: '20', label: '20 seconds' }, { value: '30', label: '30 seconds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe prompts only', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'memory-match',
    name: 'Memory Match',
    category: 'Puzzle',
    description: 'Flip your own board and find the pairs.',
    icon: 'layout-grid',
    accent: 'green',
    status: 'playable',
    players: '1–6',
    duration: '5 min',
    settings: [
      { key: 'deck', label: 'Card deck', kind: 'select', default: 'animals', options: [
        { value: 'animals', label: 'Animals' }, { value: 'shapes', label: 'Shapes & Icons' },
      ] },
      { key: 'boardSize', label: 'Board size', kind: 'select', default: '16', options: [
        { value: '12', label: '12 cards (6 pairs)' }, { value: '16', label: '16 cards (8 pairs)' },
      ] },
      { key: 'roundSeconds', label: 'Time limit', kind: 'select', default: '120', options: [
        { value: '60', label: '60 seconds' }, { value: '90', label: '90 seconds' }, { value: '120', label: '120 seconds' }, { value: '180', label: '180 seconds' },
      ] },
    ],
  },
  {
    id: 'doodle-dash',
    name: 'Doodle Dash',
    category: 'Creative',
    description: 'Draw on your phone while everyone else guesses.',
    icon: 'pen-tool',
    accent: 'teal',
    status: 'playable',
    players: '3–8',
    duration: '15 min',
    settings: [
      { key: 'turns', label: 'Turns each', kind: 'select', default: '1', options: [
        { value: '1', label: '1 drawing each' },
        { value: '2', label: '2 drawings each' },
        { value: '3', label: '3 drawings each' },
      ] },
      { key: 'turnSeconds', label: 'Drawing time', kind: 'select', default: '80', options: [
        { value: '60', label: '60 seconds' },
        { value: '80', label: '80 seconds' },
        { value: '100', label: '100 seconds' },
      ] },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe words, no guesses on TV', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'four-in-a-row',
    name: 'Four in a Row',
    category: 'Board',
    description: 'Drop discs to line up four on the big-screen board.',
    icon: 'circle-dot',
    accent: 'pink',
    status: 'playable',
    players: '2',
    duration: '5–10 min',
    settings: [
      {
        key: 'bestOf',
        label: 'Match series',
        kind: 'select',
        default: '1',
        options: [
          { value: '1', label: 'Best of 1' },
          { value: '3', label: 'Best of 3' },
          { value: '5', label: 'Best of 5' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
  {
    id: 'dots-and-boxes',
    name: 'Dots and Boxes',
    category: 'Board',
    description: 'Connect the dots and claim the boxes.',
    icon: 'layout-grid',
    accent: 'teal',
    status: 'playable',
    players: '2–4',
    duration: '10 min',
    settings: [
      { key: 'gridSize', label: 'Grid size', kind: 'select', default: '4', options: [
        { value: '3', label: '3×3 boxes' }, { value: '4', label: '4×4 boxes' }, { value: '5', label: '5×5 boxes' },
      ] },
      { key: 'turnSeconds', label: 'Turn timer', kind: 'select', default: 'off', options: [
        { value: 'off', label: 'Off' }, { value: '30', label: '30 seconds' }, { value: '60', label: '60 seconds' },
      ] },
    ],
  },
  {
    id: 'noughts-and-crosses',
    name: 'Noughts and Crosses',
    category: 'Board',
    description: 'Take turns and make three in a row.',
    icon: 'hash',
    accent: 'pink',
    status: 'playable',
    players: '2',
    duration: '5 min',
    settings: [
      {
        key: 'bestOf',
        label: 'Match series',
        kind: 'select',
        default: '1',
        options: [
          { value: '1', label: 'Best of 1' },
          { value: '3', label: 'Best of 3' },
          { value: '5', label: 'Best of 5' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
  {
    id: 'snakes-and-ladders',
    name: 'Snakes and Ladders',
    category: 'Board',
    description: 'Race to square 100; ladders lift and snakes drop.',
    icon: 'dices',
    accent: 'amber',
    status: 'playable',
    players: '2–6',
    duration: '15 min',
    settings: [
      {
        key: 'boardPreset',
        label: 'Board preset',
        kind: 'select',
        default: 'classic',
        options: [
          { value: 'classic', label: 'Classic 10×10' },
          { value: 'turbo', label: 'Turbo Climbers' },
          { value: 'gauntlet', label: 'Snake Gauntlet' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
  {
    id: 'battleships',
    name: 'Battleships',
    category: 'Board',
    description: 'Hide your fleet, then search the grid.',
    icon: 'target',
    accent: 'teal',
    status: 'playable',
    players: '2–6',
    duration: '10 min',
    settings: [
      { key: 'fleetPreset', label: 'Fleet preset', kind: 'select', default: 'classic', options: [
        { value: 'fast', label: '3-ship Fast [3,2,2]' },
        { value: 'classic', label: '4-ship Classic [4,3,2,2]' },
        { value: 'heavy', label: '5-ship Heavy [4,3,3,2,2]' },
        { value: 'asymmetric', label: '4-ship Asymmetric [5,3,2,1]' },
      ] },
      { key: 'turnSeconds', label: 'Turn timer', kind: 'select', default: 'off', options: [
        { value: 'off', label: 'Off' }, { value: '30', label: '30 seconds' }, { value: '60', label: '60 seconds' },
      ] },
    ],
  },
  {
    id: 'yuno',
    name: yunoName,
    category: 'Card',
    description: 'Match colors, make moves, and be first to empty your hand.',
    icon: 'layers',
    accent: 'teal',
    status: 'playable',
    players: '2–10',
    settings: [
      {
        key: 'matchFormat',
        label: 'Match format',
        kind: 'select',
        default: 'classic-500',
        options: [
          { value: 'classic-500', label: 'Classic 500 (official)' },
          { value: 'quick-game', label: 'Quick game (1 round)' },
          { value: 'full-podium', label: 'Full podium (play to last)' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
          { value: '90', label: '90 seconds' },
        ],
      },
    ],
  },
  {
    id: 'snap',
    name: 'Snap!',
    category: 'Card',
    description: 'Be first to claim the matching cards.',
    icon: 'layers',
    accent: 'amber',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [
      { key: 'dealSpeed', label: 'Deal speed', kind: 'select', default: 'normal', options: [
        { value: 'fast', label: 'Fast (1.0s)' },
        { value: 'normal', label: 'Normal (1.5s)' },
        { value: 'relaxed', label: 'Relaxed (2.2s)' },
      ] },
    ],
  },
  {
    id: 'make-21',
    name: 'Make 21',
    category: 'Card',
    description: 'Real-life Blackjack with play-money chips (no real money).',
    icon: 'spade',
    accent: 'green',
    status: 'playable',
    players: '2–6',
    duration: '10 min',
    settings: [
      {
        key: 'rounds',
        label: 'Rounds',
        kind: 'select',
        default: '5',
        options: [
          { value: '1', label: '1 round' },
          { value: '3', label: '3 rounds' },
          { value: '5', label: '5 rounds' },
          { value: '10', label: '10 rounds' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
  {
    id: 'bluff-cheat',
    name: 'Bluff / Cheat',
    category: 'Card',
    description: 'Keep a straight face.',
    icon: 'scale',
    accent: 'pink',
    status: 'playable',
    players: '2–8',
    duration: '10 min',
    settings: [],
  },
  {
    id: 'sneak-peek',
    name: 'Sneak Peek',
    category: 'Card',
    description: 'A little memory goes a long way.',
    icon: 'layers',
    accent: 'teal',
    status: 'playable',
    players: '2–8',
    duration: '8 min a round',
    settings: [
      {
        key: 'matchLength',
        label: 'Match length',
        kind: 'select',
        default: '1',
        options: [
          { value: '1', label: '1 round' },
          { value: '3', label: '3 rounds' },
          { value: '5', label: '5 rounds' },
          { value: 'to100', label: 'Until someone reaches 100' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: '30',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
  {
    id: 'bumper-blobs',
    name: 'Bumper Blobs',
    category: 'Party',
    description: 'A colorful collision course.',
    icon: 'circle-dot',
    accent: 'green',
    status: 'playable',
    players: '2–8',
    duration: '5–15 min',
    settings: [
      {
        key: 'rounds',
        label: 'Rounds',
        kind: 'select',
        default: '3',
        options: [
          { value: '3', label: '3 rounds' },
          { value: '5', label: '5 rounds' },
          { value: '7', label: '7 rounds' },
        ],
      },
    ],
  },
  {
    id: 'hot-potato-meteor',
    name: 'Hot Potato Meteor',
    category: 'Party',
    description: 'Don’t get caught holding it.',
    icon: 'target',
    accent: 'amber',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [],
  },
  {
    id: 'bomb-pass',
    name: 'Bomb Pass',
    category: 'Party',
    description: 'Pass it before time runs out.',
    icon: 'target',
    accent: 'pink',
    status: 'playable',
    players: '2–8',
    duration: '5 min',
    settings: [],
  },
  {
    id: 'bomb-defuse',
    name: 'Bomb Defuse',
    category: 'Party',
    description: 'Work together under pressure.',
    icon: 'dices',
    accent: 'amber',
    status: 'playable',
    players: '2–8',
    duration: '10 min',
    team: true,
    settings: [
      {
        key: 'bombs',
        label: 'Bombs',
        kind: 'select',
        default: '3',
        options: [
          { value: '3', label: '3 bombs' },
          { value: '5', label: '5 bombs' },
        ],
      },
      {
        key: 'bombSeconds',
        label: 'Time per bomb',
        kind: 'select',
        default: '180',
        options: [
          { value: '120', label: '2 minutes' },
          { value: '180', label: '3 minutes' },
          { value: '240', label: '4 minutes' },
        ],
      },
      {
        key: 'difficulty',
        label: 'Difficulty',
        kind: 'select',
        default: 'normal',
        options: [
          { value: 'easy', label: 'Easy (2 modules)' },
          { value: 'normal', label: 'Normal (3 modules)' },
          { value: 'hard', label: 'Hard (4 modules)' },
        ],
      },
    ],
  },
  {
    id: 'pass-the-poison',
    name: 'Pass the Poison',
    category: 'Party',
    description: 'Trust is part of the game.',
    icon: 'scale',
    accent: 'green',
    status: 'playable',
    players: '2–8',
    duration: '8 min',
    settings: [],
  },
  {
    id: 'mini-golf-showdown',
    name: 'Mini-Golf Showdown',
    category: 'Party',
    description: 'Line up your perfect shot.',
    icon: 'hash',
    accent: 'green',
    status: 'playable',
    players: '2–8',
    duration: '5–30 min',
    settings: [
      {
        key: 'holes',
        label: 'Holes',
        kind: 'select',
        default: '3',
        options: [
          { value: '3', label: '3 holes' },
          { value: '6', label: '6 holes' },
          { value: '9', label: '9 holes' },
          { value: '18', label: '18 holes' },
        ],
      },
    ],
  },
  {
    id: 'tambola',
    name: 'Tambola',
    category: 'Party',
    description: 'Mark a private ticket as the TV calls 1–90, then claim each prize.',
    icon: 'hash',
    accent: 'amber',
    status: 'playable',
    players: '2–10',
    duration: '10–20 min',
    settings: [
      { key: 'tickets', label: 'Tickets each', kind: 'select', default: '1', options: [
        { value: '1', label: '1 ticket' }, { value: '2', label: '2 tickets' }, { value: '3', label: '3 tickets' },
      ] },
      { key: 'callSeconds', label: 'Call speed', kind: 'select', default: '8', options: [
        { value: '5', label: '5 seconds' }, { value: '8', label: '8 seconds' }, { value: '12', label: '12 seconds' },
      ] },
      { key: 'marking', label: 'Marking', kind: 'select', default: 'tap', options: [
        { value: 'tap', label: 'Tap to mark' }, { value: 'auto', label: 'Mark automatically' },
      ] },
      { key: 'fullHouses', label: 'Full Houses', kind: 'select', default: '1', options: [
        { value: '1', label: '1 Full House' }, { value: '2', label: '2 Full Houses' },
      ] },
    ],
  },
  {
    id: 'shape-and-guess',
    name: 'Shape & Guess',
    category: 'Creative',
    description: 'Build it from 3D shapes while friends guess.',
    icon: 'pen-tool',
    accent: 'teal',
    status: 'playable',
    players: '3–8',
    duration: '15 min',
    settings: [
      {
        key: 'turns',
        label: 'Turns each',
        kind: 'select',
        default: '1',
        options: [
          { value: '1', label: '1' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Time to build',
        kind: 'select',
        default: '100',
        options: [
          { value: '60', label: '60 seconds' },
          { value: '80', label: '80 seconds' },
          { value: '100', label: '100 seconds' },
        ],
      },
      { key: 'kidsMode', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Kid-safe words, no guesses on TV', default: false, hasSafeContent: true },
    ],
  },
  {
    id: 'city-maharaja',
    name: 'City Maharaja',
    category: 'Board',
    description: 'Buy Indian cities, trade, build and finish the richest in pretend money.',
    icon: 'dices',
    accent: 'amber',
    status: 'playable',
    players: '2–6',
    duration: '30–45 min',
    settings: [
      { key: 'rounds', label: 'Length', kind: 'select', default: '20', options: [
        { value: '12', label: '12 rounds' }, { value: '20', label: '20 rounds' }, { value: '30', label: '30 rounds' },
      ] },
      { key: 'turnSeconds', label: 'Turn timer', kind: 'select', default: '60', options: [
        { value: 'off', label: 'Off' }, { value: '30', label: '30 seconds' }, { value: '60', label: '60 seconds' }, { value: '90', label: '90 seconds' },
      ] },
      { key: 'cardMix', label: 'Khabar cards', kind: 'select', default: 'friendly', options: [
        { value: 'friendly', label: 'Friendly' }, { value: 'risky', label: 'Risky' },
      ] },
    ],
  },
  {
    id: 'ludo-blitz',
    name: 'Ludo Blitz',
    category: 'Board',
    description: 'Race your tokens home with safe stars, captures, and bonus rolls.',
    icon: 'dices',
    accent: 'pink',
    status: 'playable',
    players: '2–4',
    duration: '10–20 min',
    settings: [
      {
        key: 'ludoMode',
        label: 'Mode',
        kind: 'select',
        default: 'blitz',
        options: [
          { value: 'blitz', label: 'Blitz (2 tokens)' },
          { value: 'classic', label: 'Classic (4 tokens)' },
        ],
      },
      {
        key: 'ludoFinish',
        label: 'Finish rule',
        kind: 'select',
        default: 'first-to-finish',
        options: [
          { value: 'first-to-finish', label: 'First to finish' },
          { value: 'full-podium', label: 'Full podium' },
        ],
      },
      {
        key: 'turnSeconds',
        label: 'Turn timer',
        kind: 'select',
        default: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: '30', label: '30 seconds' },
          { value: '60', label: '60 seconds' },
        ],
      },
    ],
  },
]

export const categories = ['Board', 'Card', 'Creative', 'Party', 'Puzzle', 'Word']

const categoryOrder = new Map(categories.map((category, index) => [category, index]))

games.sort((left, right) => {
  const statusDifference = (left.status === 'playable' ? 0 : 1) - (right.status === 'playable' ? 0 : 1)
  if (statusDifference !== 0) return statusDifference
  const categoryDifference =
    (categoryOrder.get(left.category) ?? categories.length) -
    (categoryOrder.get(right.category) ?? categories.length)
  return categoryDifference || left.name.localeCompare(right.name)
})

export function findGame(gameId: string): GameEntry | undefined {
  return games.find((game) => game.id === gameId)
}
