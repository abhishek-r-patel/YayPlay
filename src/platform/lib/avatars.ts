export const DEFAULT_AVATAR_ID = '08-star'

export const avatarChoices = [
  ['01-cat', 'Cat'], ['02-dog', 'Dog'], ['03-rabbit', 'Rabbit'], ['04-bird', 'Bird'],
  ['05-fish', 'Fish'], ['06-ghost', 'Ghost'], ['08-star', 'Star'],
  ['09-fox', 'Fox'], ['10-bear', 'Bear'], ['11-frog', 'Frog'],
  ['13-owl', 'Owl'], ['14-penguin', 'Penguin'], ['15-bee', 'Bee'], ['16-butterfly', 'Butterfly'],
  ['17-octopus', 'Octopus'], ['18-crab', 'Crab'], ['19-dinosaur', 'Dinosaur'], ['20-snail', 'Snail'],
  ['21-seahorse', 'Seahorse'], ['22-dolphin', 'Dolphin'], ['23-mushroom', 'Mushroom'],
  ['25-planet', 'Planet'], ['26-moon', 'Moon'], ['27-lightning', 'Lightning'],
  ['28-controller', 'Controller'], ['29-ice-cream', 'Ice cream'],
  ['31-paw', 'Paw'], ['32-heart', 'Heart'], ['33-balloon', 'Balloon'],
  ['35-flower', 'Flower'], ['36-cloud', 'Cloud'], ['37-flame', 'Flame'], ['38-music-note', 'Music note'],
  ['39-bell', 'Bell'], ['40-apple', 'Apple'], ['41-cherries', 'Cherries'], ['42-strawberry', 'Strawberry'],
  ['43-leaf', 'Leaf'], ['44-tree', 'Tree'], ['45-cactus', 'Cactus variant'], ['46-crown', 'Crown'],
  ['47-anchor', 'Anchor'], ['48-shield', 'Shield'], ['49-sun', 'Sun'], ['50-rainbow', 'Rainbow'],
  ['51-snowflake', 'Snowflake'], ['52-water-drop', 'Water drop'], ['53-trophy', 'Trophy'], ['54-gem', 'Gem'],
] as const

export type AvatarId = (typeof avatarChoices)[number][0]

const avatarIds = new Set<string>(avatarChoices.map(([id]) => id))

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && avatarIds.has(value)
}

export function avatarPngColor(color: string): 'blue' | 'coral' | 'gold' | 'teal' | 'violet' {
  if (['#ff8d9c', '#b71c1c', '#ad1457'].includes(color.toLowerCase())) return 'coral'
  if (['#ffc857', '#ffe082'].includes(color.toLowerCase())) return 'gold'
  if (['#18d9c4', '#1b5e20'].includes(color.toLowerCase())) return 'teal'
  if (['#b58cff', '#7b1fa2'].includes(color.toLowerCase())) return 'violet'
  return 'blue'
}

export function avatarPath(avatarId: AvatarId, color: string): string {
  return `/avatars/png/${avatarPngColor(color)}/${avatarId}.png`
}
