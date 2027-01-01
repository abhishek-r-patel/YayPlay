export type ModuleKind = 'wires' | 'symbols' | 'button' | 'code'

export type WireColour = 'red' | 'blue' | 'yellow' | 'white' | 'black'
export type ButtonColour = 'red' | 'blue' | 'yellow' | 'white'
export type ButtonLabel = 'PRESS' | 'HOLD' | 'STOP' | 'GO'
export type LampColour = 'red' | 'green' | 'blue'

export type Puzzle =
  | { kind: 'wires'; wires: WireColour[] }
  | { kind: 'symbols'; symbols: string[] }
  | { kind: 'button'; colour: ButtonColour; label: ButtonLabel }
  | { kind: 'code'; batteries: number; lamp: LampColour; serial: string }

export const MODULE_KINDS: readonly ModuleKind[] = ['wires', 'symbols', 'button', 'code']

export const SYMBOL_NAMES: Record<string, string> = {
  '★': 'star', '☾': 'moon', '♣': 'club', '♦': 'diamond', '♥': 'heart', '♠': 'spade',
  '✿': 'flower', '♫': 'music notes', '▲': 'triangle', '●': 'circle', '■': 'square', '✚': 'plus',
  '☼': 'sun', '♜': 'rook', '♞': 'knight', 'Ω': 'omega', 'Ψ': 'trident', 'λ': 'lambda',
}

export const SYMBOL_COLUMNS: readonly (readonly string[])[] = [
  ['★', 'Ω', '♣', '✿', '▲', '♞', '☾'],
  ['♫', '★', '■', '♦', 'λ', '☼', '♜'],
  ['♠', '✚', 'Ω', '●', '♫', 'Ψ', '♥'],
  ['☼', '♞', 'Ψ', '▲', '♠', '■', '✚'],
]

const WIRE_COLOURS: readonly WireColour[] = ['red', 'blue', 'yellow', 'white', 'black']
const BUTTON_COLOURS: readonly ButtonColour[] = ['red', 'blue', 'yellow', 'white']
const BUTTON_LABELS: readonly ButtonLabel[] = ['PRESS', 'HOLD', 'STOP', 'GO']
const LAMP_DIGITS: Record<LampColour, number> = { red: 7, green: 2, blue: 5 }

export function randomInt(max: number): number {
  // Redraw values from the uneven tail, which would favour low numbers.
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % max)
  let value = crypto.getRandomValues(new Uint32Array(1))[0]!
  while (value >= limit) value = crypto.getRandomValues(new Uint32Array(1))[0]!
  return value % max
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)]!
}

export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** The only column holding all of these symbols, or null when none or several do. */
function columnFor(symbols: readonly string[]): readonly string[] | null {
  const matches = SYMBOL_COLUMNS.filter((column) => symbols.every((symbol) => column.includes(symbol)))
  return matches.length === 1 ? matches[0]! : null
}

export function makePuzzle(kind: ModuleKind): Puzzle {
  if (kind === 'wires') {
    return { kind, wires: Array.from({ length: 3 + randomInt(4) }, () => pick(WIRE_COLOURS)) }
  }
  if (kind === 'symbols') {
    for (;;) {
      const symbols = shuffled(pick(SYMBOL_COLUMNS)).slice(0, 4)
      if (columnFor(symbols)) return { kind, symbols }
    }
  }
  if (kind === 'button') return { kind, colour: pick(BUTTON_COLOURS), label: pick(BUTTON_LABELS) }
  return {
    kind,
    batteries: 1 + randomInt(4),
    lamp: pick(Object.keys(LAMP_DIGITS) as LampColour[]),
    serial: `${randomInt(10)}${randomInt(10)}`,
  }
}

// The solvers below must say exactly what MANUAL_PAGES says.

/** Index of the wire to cut. */
export function solveWires(wires: readonly WireColour[]): number {
  if (!wires.includes('red')) return 1
  if (wires.filter((wire) => wire === 'blue').length >= 2) return wires.lastIndexOf('blue')
  const last = wires[wires.length - 1]
  if (last === 'yellow' || last === 'white') return 0
  if (wires.length > 3) return 2
  return wires.length - 1
}

/** Symbols in the order they must be pressed. */
export function solveSymbols(symbols: readonly string[]): string[] {
  return columnFor(symbols)!.filter((symbol) => symbols.includes(symbol))
}

/** null means press once; a number means hold until the timer shows that digit. */
export function solveButton(colour: ButtonColour, label: ButtonLabel): number | null {
  if (colour === 'red' && label === 'HOLD') return null
  if (colour === 'blue') return 4
  if (label === 'STOP') return 1
  if (colour === 'yellow') return 5
  return null
}

export function solveCode(batteries: number, lamp: LampColour, serial: string): string {
  const serialSum = [...serial].reduce((sum, digit) => sum + Number(digit), 0)
  return `${batteries}${LAMP_DIGITS[lamp]}${serialSum % 10}`
}

export type ManualPage = { kind: ModuleKind; title: string; intro: string; rules: readonly string[] }

export const MANUAL_PAGES: readonly ManualPage[] = [
  {
    kind: 'wires',
    title: 'Wires',
    intro: 'Cut one wire. Count from the top. Use the first rule that fits.',
    rules: [
      'No red wire: cut the second wire.',
      'Two or more blue wires: cut the last blue wire.',
      'Last wire is yellow or white: cut the first wire.',
      'More than three wires: cut the third wire.',
      'Otherwise: cut the last wire.',
    ],
  },
  {
    kind: 'symbols',
    title: 'Symbols',
    intro: 'Find the one column that has all four symbols. Press them from top to bottom of that column.',
    rules: SYMBOL_COLUMNS.map((column, index) => `Column ${index + 1}: ${column.join('  ')}`),
  },
  {
    kind: 'button',
    title: 'Button',
    intro: 'Use the first rule that fits. “Hold” means start holding, then release while the timer shows that digit.',
    rules: [
      'Red button that says HOLD: press once.',
      'Blue button: hold, release on a 4.',
      'Button that says STOP: hold, release on a 1.',
      'Yellow button: hold, release on a 5.',
      'Otherwise: press once.',
    ],
  },
  {
    kind: 'code',
    title: 'Code',
    intro: 'Build the three digits from the clues, then enter them.',
    rules: [
      'First digit: the number of batteries.',
      'Second digit: red lamp 7, green lamp 2, blue lamp 5.',
      'Third digit: add the two serial digits and keep the last digit of the total.',
    ],
  },
]
