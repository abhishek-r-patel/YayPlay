import {
  Check, CircleDot, Clock3, Dices, Gamepad2, Hash, LayoutGrid, Layers,
  Lightbulb, ListChecks, Palette, PenTool, Repeat, Scale, Spade, Target,
  Type, Users,
} from 'lucide-react'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { categories, games } from '../../../games/registry'
import type { GameEntry, GameIcon } from '../../../games/registry'

const icons: Record<GameIcon, LucideIcon> = {
  lightbulb: Lightbulb,
  type: Type,
  'layout-grid': LayoutGrid,
  'pen-tool': PenTool,
  palette: Palette,
  repeat: Repeat,
  'list-checks': ListChecks,
  scale: Scale,
  hash: Hash,
  dices: Dices,
  'circle-dot': CircleDot,
  layers: Layers,
  spade: Spade,
  target: Target,
}

function GameArtwork({ game }: { game: GameEntry }) {
  const [unavailable, setUnavailable] = useState(false)
  const artworkBase = `${import.meta.env.BASE_URL}game-art/`
  return <div className="game-artwork" aria-hidden="true">
    <img className="game-artwork-default" src={`${artworkBase}default.svg`} alt="" />
    {!unavailable && <img className="game-artwork-image" src={`${artworkBase}${game.id}.webp`} alt="" loading="lazy"
      onError={() => setUnavailable(true)} />}
  </div>
}

function GameIconTile({ game }: { game: GameEntry }) {
  const [source, setSource] = useState<'game' | 'category' | 'built-in'>('game')
  const Icon = icons[game.icon]
  const iconBase = `${import.meta.env.BASE_URL}game-icons/`
  const filename = source === 'game' ? game.id : `default-${game.category.toLowerCase()}`
  return <span className="game-icon" aria-hidden="true">
    {source === 'built-in' ? <Icon /> : <img src={`${iconBase}${filename}.png`} alt=""
      onError={() => setSource((current) => current === 'game' ? 'category' : 'built-in')} />}
  </span>
}

type Props = {
  onSelect?: (gameId: string) => void
  selectedId?: string
  disabled?: boolean
}

export function GamePicker({ onSelect, selectedId, disabled = false }: Props) {
  const [category, setCategory] = useState('All')
  const ordered = [...games].sort((left, right) =>
    Number(right.id === 'yuno') - Number(left.id === 'yuno'))
  const visible = category === 'All' ? ordered : ordered.filter((game) => game.category === category)
  const categoryOrder = category === 'All'
    ? [...categories].sort((left, right) => Number(right === 'Card') - Number(left === 'Card'))
    : [category]
  return <section className="game-picker" id="games" aria-labelledby="games-heading">
    <div className="section-heading">
      <div><span className="eyebrow">PICK YOUR NEXT FAVORITE</span><h2 id="games-heading">The game shelf.</h2></div>
      <p>One game is ready to play. The rest are on their way.</p>
    </div>
    <div className="game-filters" aria-label="Filter games">
      {['All', ...categories].map((name) => <button type="button" key={name}
        className={`filter-pill ${category === name ? 'filter-active' : ''}`}
        disabled={disabled} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
    </div>
    <p className="filter-result" role="status">{visible.length} {visible.length === 1 ? 'game' : 'games'} shown.</p>
    {categoryOrder.map((categoryName) => <div className="category" key={categoryName}>
      <h3>{categoryName}<span>{visible.filter((game) => game.category === categoryName).length}</span></h3>
      <div className="game-grid">
        {visible.filter((game) => game.category === categoryName).map((game) => {
          return <article className={`game-tile ${game.status === 'playable' ? 'game-tile-featured' : 'game-tile-coming-soon'}`}
            data-accent={game.accent} key={game.id}>
            <GameArtwork game={game} />
            <div className="tile-top">
              <GameIconTile game={game} />
              <span className={`badge ${game.status === 'playable' ? 'badge-ready' : ''}`}>
                {game.status === 'playable' ? 'PLAYABLE NOW' : 'COMING SOON'}
              </span>
            </div>
            <span className="game-category">{game.category}</span>
            <h4>{game.name}</h4>
            <p>{game.description}</p>
            <div className="tile-footer">
              <span><Users aria-hidden="true" />{game.players} players</span>
              {game.duration && <span><Clock3 aria-hidden="true" />{game.duration}</span>}
            </div>
            {game.status === 'playable' && onSelect && <button type="button" className="button button-secondary game-select"
              disabled={disabled} aria-pressed={selectedId === game.id} onClick={() => onSelect(game.id)}>
              {selectedId === game.id ? <Check aria-hidden="true" /> : <Gamepad2 aria-hidden="true" />}
              {selectedId === game.id ? 'Selected' : 'Select game'}
            </button>}
          </article>
        })}
      </div>
    </div>)}
  </section>
}
