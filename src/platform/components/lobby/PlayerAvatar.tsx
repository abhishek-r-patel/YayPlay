import type { AvatarId } from '../../lib/avatars'
import { avatarPath, DEFAULT_AVATAR_ID, isAvatarId } from '../../lib/avatars'
import type { CSSProperties } from 'react'

type Props = {
  avatarId?: string
  color: string
  name: string
  className?: string
}

export function PlayerAvatar({ avatarId, color, name, className = 'avatar' }: Props) {
  const stableId: AvatarId = isAvatarId(avatarId) ? avatarId : DEFAULT_AVATAR_ID
  return <span className={`${className} player-avatar-image`}
    style={{ '--avatar-color': color } as CSSProperties} aria-hidden="true">
    <img src={avatarPath(stableId, color)} alt="" draggable={false}
      onError={(event) => {
        event.currentTarget.style.display = 'none'
        const fallback = event.currentTarget.nextElementSibling
        if (fallback instanceof HTMLElement) fallback.style.display = 'grid'
      }} />
    <span className="player-avatar-fallback">{name.slice(0, 1).toUpperCase()}</span>
  </span>
}
