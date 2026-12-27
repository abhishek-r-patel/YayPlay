import type { GameSettingDefinition, GameSettings } from '../../games/registry'

function validValue(definition: GameSettingDefinition, value: unknown): value is string | number | boolean {
  if (definition.kind === 'select') return typeof value === 'string' && definition.options.some((option) => option.value === value)
  if (definition.kind === 'number') {
    return typeof value === 'number' && Number.isInteger(value) && value >= definition.min &&
      value <= definition.max && (value - definition.min) % definition.step === 0
  }
  return typeof value === 'boolean'
}

export function defaultGameSettings(definitions: readonly GameSettingDefinition[]): GameSettings {
  return Object.fromEntries(definitions.map((definition) => [definition.key, definition.default]))
}

export function validateGameSettings(
  definitions: readonly GameSettingDefinition[],
  input: GameSettings,
): GameSettings {
  const expected = new Set(definitions.map((definition) => definition.key))
  if (Object.keys(input).some((key) => !expected.has(key))) {
    throw new Error('This game does not support one or more selected settings.')
  }
  const output = defaultGameSettings(definitions)
  for (const definition of definitions) {
    const value = input[definition.key]
    if (value !== undefined && !validValue(definition, value)) {
      throw new Error(`${definition.label} has an invalid value.`)
    }
    if (definition.kind === 'boolean' && value === true && !definition.hasSafeContent) {
      throw new Error(`${definition.label} is unavailable because this game has no supported safe content.`)
    }
    if (value !== undefined) output[definition.key] = value
  }
  return output
}
