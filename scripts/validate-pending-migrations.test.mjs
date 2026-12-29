import assert from 'node:assert/strict'
import test from 'node:test'

import { validatePendingMigrations } from './validate-pending-migrations.mjs'

const expected = '20261228010000_yayplay_room_avatars.sql'
const expectedBatch = [
  '20261229000000_yayplay_platform_v5.sql',
  '20261230000000_yayplay_host_checkpoints_v6.sql',
  '20261230010000_yayplay_match_formats_v7.sql',
]

test('accepts exactly one reviewed pending migration from text or JSON preview output', () => {
  assert.equal(validatePendingMigrations(`Pushing migration ${expected}`, expected), null)
  assert.equal(validatePendingMigrations(JSON.stringify([{ migration: expected }]), expected), null)
})

test('accepts an exact reviewed comma-separated migration batch', () => {
  const allowlist = expectedBatch.join(',')
  assert.equal(validatePendingMigrations(expectedBatch.join('\n'), allowlist), null)
  assert.match(
    validatePendingMigrations(expectedBatch.slice(0, 2).join('\n'), allowlist),
    /Expected only/,
  )
  assert.match(
    validatePendingMigrations(`${expectedBatch.join('\n')}\n20261230020000_extra.sql`, allowlist),
    /20261230020000_extra\.sql/,
  )
})

test('rejects no pending migration, extra migrations and unexpected migration names', () => {
  assert.match(validatePendingMigrations('No migrations to apply', expected), /preview listed: none/)
  assert.match(
    validatePendingMigrations(`${expected}\n20261228020000_extra_change.sql`, expected),
    /20261228020000_extra_change\.sql/,
  )
  assert.match(
    validatePendingMigrations('20261228020000_different.sql', expected),
    /Expected only/,
  )
})

test('rejects duplicate formatting as harmless repetition', () => {
  assert.equal(validatePendingMigrations(`${expected}\n${expected}`, expected), null)
})
