import type { GameEntry, GameSettings } from '../../../games/registry'

type Props = {
  game: GameEntry
  value: GameSettings
  onChange: (value: GameSettings) => void
  disabled?: boolean
}

export function GameSettings({ game, value, onChange, disabled = false }: Props) {
  if (game.settings.length === 0) return null
  return <fieldset className="game-settings" disabled={disabled}>
    <legend>{game.name} settings</legend>
    {game.settings.map((definition) => <label key={definition.key}>
      <span>{definition.label}</span>
      {definition.kind === 'select' && <select value={String(value[definition.key])}
        onChange={(event) => onChange({ ...value, [definition.key]: event.target.value })}>
        {definition.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>}
      {definition.kind === 'number' && <input type="number" min={definition.min} max={definition.max} step={definition.step}
        value={Number(value[definition.key])}
        onChange={(event) => onChange({ ...value, [definition.key]: event.target.valueAsNumber })} />}
      {definition.kind === 'boolean' && <span className="setting-toggle">
        <input type="checkbox" checked={value[definition.key] === true}
          disabled={disabled || !definition.hasSafeContent}
          onChange={(event) => onChange({ ...value, [definition.key]: event.target.checked })} />
        {definition.hasSafeContent ? definition.enabledLabel : `${definition.label} is unavailable for this game.`}
      </span>}
    </label>)}
  </fieldset>
}
