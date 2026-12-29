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
  const url = avatarPath(stableId, color)
  return <span className={`${className} player-avatar-image`}
    style={{ '--avatar-color': color, '--avatar-mask': `url("${url}")` } as CSSProperties}
    data-avatar-id={stableId} aria-hidden="true">
    <span className="player-avatar-svg-mask" />
    <span className="player-avatar-fallback">{name.slice(0, 1).toUpperCase()}</span>
  </span>
}
