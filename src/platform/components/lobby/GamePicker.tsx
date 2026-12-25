import { Check, Gamepad2 } from 'lucide-react'
import { categories, games } from '../../../games/registry'

export function GamePicker({ onSelect, selected = false }: { onSelect?: () => void; selected?: boolean }) {
  return <section className="game-picker">
    <div className="section-heading"><div><span className="eyebrow">THE GAME SHELF</span><h2>Pick your next obsession.</h2></div><span className="soft-label">More fun on the way</span></div>
    {categories.map((category) => <div className="category" key={category}>
      <h3>{category}</h3>
      <div className="game-grid">
        {games.filter((game) => game.category === category).map((game) => <article className={`game-tile ${game.status === 'playable' ? 'game-tile-featured' : ''}`} key={game.name}>
          <div className="tile-top"><span className={`badge ${game.status === 'playable' ? 'badge-ready' : ''}`}>{game.status === 'playable' ? 'PLAYABLE' : 'COMING SOON'}</span></div>
          <h4>{game.name}</h4><p>{game.description}</p>
          <span className="tile-footer">{game.players ?? 'Locked for now'}</span>
          {game.status === 'playable' && onSelect && <button type="button" className="button button-secondary game-select" aria-pressed={selected} onClick={onSelect}>{selected ? <Check aria-hidden="true" /> : <Gamepad2 aria-hidden="true" />}{selected ? 'Selected' : 'Select game'}</button>}
        </article>)}
      </div>
    </div>)}
  </section>
}
