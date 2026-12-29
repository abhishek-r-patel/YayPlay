import { useRef } from 'react'
import type { CSSProperties } from 'react'
import { X } from 'lucide-react'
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

function AvatarMaskIcon({ id, color }: { id: AvatarId; color: string }) {
  const url = avatarPath(id, color)
  return <span className="player-avatar-svg-mask"
    style={{ '--avatar-color': color, '--avatar-mask': `url("${url}")` } as CSSProperties}
    data-avatar-id={id} aria-hidden="true" />
}

export function PlayerDetails({
  name, color, avatarId, onNameChange, onColorChange, onAvatarChange, nameLabel = 'Player name',
}: Props) {
  const drawer = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const currentLabel = avatarChoices.find(([id]) => id === avatarId)?.[1] ?? 'Avatar'
  const closeDrawer = () => {
    drawer.current?.close()
    trigger.current?.focus()
  }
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
    <div className="avatar-picker-row">
      <div className="avatar-picker-preview">
        <span className="avatar-preview-badge" style={{ borderColor: color }}>
          <AvatarMaskIcon id={avatarId} color={color} />
        </span>
        <div>
          <span className="avatar-preview-label">Avatar icon</span>
          <strong>{currentLabel}</strong>
        </div>
      </div>
      <button ref={trigger} type="button" className="button button-secondary"
        aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
        Change
      </button>
    </div>
    <dialog ref={drawer} className="avatar-drawer" aria-labelledby="avatar-drawer-title"
      onCancel={(event) => {
        event.preventDefault()
        closeDrawer()
      }}>
      <div className="avatar-drawer-head">
        <h2 id="avatar-drawer-title">Choose avatar icon</h2>
        <button type="button" className="button button-secondary avatar-drawer-close" aria-label="Close avatar picker"
          onClick={closeDrawer}><X aria-hidden="true" />Done</button>
      </div>
      <fieldset className="avatar-icon-fieldset"><legend className="visually-hidden">Avatar icon</legend>
        <div className="avatar-icon-options">
          {avatarChoices.map(([id, label]) => <label key={id} className="avatar-icon-choice"
            title={label}>
            <input type="radio" name="avatar" checked={avatarId === id} onChange={() => onAvatarChange(id)} />
            <AvatarMaskIcon id={id} color={color} />
            <span className="visually-hidden">{label}</span>
          </label>)}
        </div>
      </fieldset>
    </dialog>
  </>
}
