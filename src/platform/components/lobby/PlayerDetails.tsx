export const avatarColors = [
  { name: 'Red', value: '#b71c1c' }, { name: 'Blue', value: '#0d47a1' },
  { name: 'Green', value: '#1b5e20' }, { name: 'Yellow', value: '#ffe082' },
  { name: 'Purple', value: '#7b1fa2' }, { name: 'Pink', value: '#ad1457' },
]

type Props = {
  name: string
  color: string
  onNameChange: (name: string) => void
  onColorChange: (color: string) => void
  nameLabel?: string
}

export function PlayerDetails({ name, color, onNameChange, onColorChange, nameLabel = 'Player name' }: Props) {
  return <>
    <label htmlFor="player-name">{nameLabel}</label>
    <input id="player-name" value={name} onChange={(event) => onNameChange(event.target.value)}
      autoComplete="nickname" maxLength={24} required />
    <fieldset><legend>Avatar color</legend><div className="avatar-options">
      {avatarColors.map((option) => <label key={option.value} className="avatar-choice">
        <input type="radio" name="color" checked={color === option.value} onChange={() => onColorChange(option.value)} />
        <span className="avatar" style={{ backgroundColor: option.value }} aria-hidden="true" />{option.name}
      </label>)}
    </div></fieldset>
  </>
}
