import { readFileSync } from 'node:fs'

const MIGRATION_NAME = /\b\d{14}_[a-z0-9_-]+\.sql\b/gi

export function validatePendingMigrations(output, expectedMigration) {
  if (typeof expectedMigration !== 'string') {
    return 'The expected migration name is missing or invalid.'
  }
  const expectedList = expectedMigration
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  if (
    expectedList.length === 0 ||
    expectedList.some((name) => !/^\d{14}_[a-z0-9_-]+\.sql$/i.test(name))
  ) {
    return 'The expected migration name is missing or invalid.'
  }
  const expectedSorted = [...new Set(expectedList)].sort()
  if (expectedSorted.length !== expectedList.length) {
    return 'The expected migration list contains duplicates.'
  }
  if (typeof output !== 'string' || output.trim() === '') {
    return 'The migration preview is empty.'
  }
  const found = [...new Set(output.match(MIGRATION_NAME) ?? [])].sort()
  if (
    found.length !== expectedSorted.length ||
    found.some((name, index) => name !== expectedSorted[index])
  ) {
    const pending = found.length > 0 ? found.join(', ') : 'none'
    return `Expected only ${expectedSorted.join(', ')}; preview listed: ${pending}.`
  }
  return null
}

if (process.argv[1]?.endsWith('validate-pending-migrations.mjs')) {
  const [previewPath] = process.argv.slice(2)
  const expected = process.env.EXPECTED_PENDING_MIGRATION ?? ''
  let preview = ''
  try {
    preview = readFileSync(previewPath ?? '', 'utf8')
  } catch {
    console.error('Could not read the migration preview.')
    process.exitCode = 1
  }
  if (!process.exitCode) {
    const error = validatePendingMigrations(preview, expected)
    if (error) {
      console.error(error)
      process.exitCode = 1
    } else {
      console.log(`Verified pending migration: ${expected}`)
    }
  }
}
