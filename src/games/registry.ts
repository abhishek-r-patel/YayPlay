export type GameEntry = {
  name: string
  category: string
  description: string
  status: 'playable' | 'coming-soon'
  players?: string
}

export const games: GameEntry[] = [
  { name: 'Color Clash', category: 'Cards', description: 'Match colors, make moves, and be first to empty your hand.', status: 'playable', players: '2–10 players' },
  { name: 'Bluff / Cheat', category: 'Cards', description: 'Keep a straight face.', status: 'coming-soon' },
  { name: 'Cabo', category: 'Cards', description: 'A little memory goes a long way.', status: 'coming-soon' },
  { name: 'Bumper Blobs', category: 'Action & Physics', description: 'A colorful collision course.', status: 'coming-soon' },
  { name: 'Hot Potato Meteor', category: 'Action & Physics', description: 'Don’t get caught holding it.', status: 'coming-soon' },
  { name: 'Bomb Pass', category: 'Action & Physics', description: 'Pass it before time runs out.', status: 'coming-soon' },
  { name: 'Bomb Defuse', category: 'Bluffing', description: 'Work together under pressure.', status: 'coming-soon' },
  { name: 'Pass the Poison', category: 'Bluffing', description: 'Trust is part of the game.', status: 'coming-soon' },
  { name: 'Mini-Golf Showdown', category: 'Precision', description: 'Line up your perfect shot.', status: 'coming-soon' },
  { name: '3D Pictionary', category: 'Creative & Trivia', description: 'Make a masterpiece together.', status: 'coming-soon' },
  { name: 'Ludo Blitz', category: 'Board & Dice', description: 'A fresh spin on game night.', status: 'coming-soon' },
]

export const categories = ['Cards', 'Action & Physics', 'Bluffing', 'Precision', 'Creative & Trivia', 'Board & Dice']
