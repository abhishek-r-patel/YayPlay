import assert from 'node:assert/strict'
import test from 'node:test'

import { validatePendingMigrations } from './validate-pending-migrations.mjs'

const expected = '20261228010000_yayplay_room_avatars.sql'

test('accepts exactly one reviewed pending migration from text or JSON preview output', () => {
  assert.equal(validatePendingMigrations(`Pushing migration ${expected}`, expected), null)
  assert.equal(validatePendingMigrations(JSON.stringify([{ migration: expected }]), expected), null)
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
