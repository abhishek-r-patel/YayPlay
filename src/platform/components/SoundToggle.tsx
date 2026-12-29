import { Volume2, VolumeX } from 'lucide-react'

export function SoundToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="button button-secondary sound-toggle"
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute sound effects' : 'Unmute sound effects'}
      onClick={onToggle}
    >
      {enabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      <span className="sound-toggle-label">{enabled ? 'Sound on' : 'Muted'}</span>
    </button>
  )
}
