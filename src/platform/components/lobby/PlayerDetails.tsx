import { avatarChoices, avatarPath } from '../../lib/avatars'
import type { AvatarId } from '../../lib/avatars'

export const avatarColors = [
  { name: 'Coral', value: '#ff8d9c' }, { name: 'Blue', value: '#60a5fa' },
  { name: 'Teal', value: '#18d9c4' }, { name: 'Gold', value: '#ffc857' },
  { name: 'Violet', value: '#b58cff' },
]

type Props = {
  name: string
  color: string
  onNameChange: (name: string) => void
  onColorChange: (color: string) => void
  avatarId: AvatarId
  onAvatarChange: (avatarId: AvatarId) => void
  nameLabel?: string
}

export function PlayerDetails({
  name, color, avatarId, onNameChange, onColorChange, onAvatarChange, nameLabel = 'Player name',
}: Props) {
  return <>
    <label htmlFor="player-name">{nameLabel}</label>
    <input id="player-name" value={name} onChange={(event) => onNameChange(event.target.value)}
      autoComplete="nickname" maxLength={24} required />
    <fieldset className="avatar-color-fieldset"><legend>Player color</legend><div className="avatar-options">
      {avatarColors.map((option) => <label key={option.value} className="avatar-choice">
        <input type="radio" name="color" aria-label={option.name} checked={color === option.value}
          onChange={() => onColorChange(option.value)} />
        <span className="avatar-color-swatch" style={{ backgroundColor: option.value }} aria-hidden="true" />
        <span className="avatar-color-name">{option.name}</span>
      </label>)}
    </div></fieldset>
    <fieldset className="avatar-icon-fieldset"><legend>Avatar icon</legend>
      <div className="avatar-icon-options">
        {avatarChoices.map(([id, label]) => <label key={id} className="avatar-icon-choice"
          title={label}>
          <input type="radio" name="avatar" checked={avatarId === id} onChange={() => onAvatarChange(id)} />
          <img src={avatarPath(id, color)} alt="" aria-hidden="true" />
          <span className="visually-hidden">{label}</span>
        </label>)}
      </div>
    </fieldset>
  </>
}
