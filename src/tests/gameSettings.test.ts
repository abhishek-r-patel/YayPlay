import { describe, expect, it } from 'vitest'
import type { GameSettingDefinition } from '../games/registry'
import { defaultGameSettings, validateGameSettings } from '../platform/lib/gameSettings'

describe('shared game settings', () => {
  it('uses declared defaults and rejects unsupported values', () => {
    const definitions: GameSettingDefinition[] = [
      { key: 'rounds', label: 'Rounds', kind: 'number', min: 1, max: 5, step: 1, default: 3 },
      { key: 'seconds', label: 'Round timer', kind: 'select', default: '20', options: [
        { value: '20', label: '20 seconds' },
        { value: '60', label: '60 seconds' },
      ] },
    ]
    expect(defaultGameSettings(definitions)).toEqual({ rounds: 3, seconds: '20' })
    expect(() => validateGameSettings(definitions, { rounds: 4, secret: 'yes' })).toThrow('does not support')
    expect(() => validateGameSettings(definitions, { rounds: 0 })).toThrow('invalid value')
    expect(() => validateGameSettings(definitions, { seconds: 'off' })).toThrow('invalid value')
    expect(validateGameSettings(definitions, { rounds: 4 })).toEqual({ rounds: 4, seconds: '20' })
  })

  it('requires explicitly safe content before enabling kids mode', () => {
    const unsafe: GameSettingDefinition[] = [{
      key: 'kids', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Use kids-safe content',
      default: false, hasSafeContent: false,
    }]
    const safe: GameSettingDefinition[] = [{
      key: 'kids', label: 'Kids mode', kind: 'boolean', enabledLabel: 'Use kids-safe content',
      default: false, hasSafeContent: true,
    }]
    expect(validateGameSettings(unsafe, {})).toEqual({ kids: false })
    expect(() => validateGameSettings(unsafe, { kids: true })).toThrow('no supported safe content')
    expect(validateGameSettings(safe, { kids: true })).toEqual({ kids: true })
  })
})
