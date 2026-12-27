import assert from 'node:assert/strict'
import test from 'node:test'

import { validateMigrationTarget } from './validate-migration-target.mjs'

const valid = {
  confirmation: 'migrate-testdb',
  databaseUrl: 'postgresql://postgres.bvfowszswkvmiglwplrg:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',
  expectedConfirmation: 'migrate-testdb',
  expectedProjectRef: 'bvfowszswkvmiglwplrg',
  allowedBranch: 'beta',
  branch: 'beta',
}

test('accepts the expected branch, confirmation and project', () => {
  assert.equal(validateMigrationTarget(valid), null)
  assert.equal(
    validateMigrationTarget({
      ...valid,
      databaseUrl: 'postgresql://postgres:secret@db.bvfowszswkvmiglwplrg.supabase.co:5432/postgres',
    }),
    null,
  )
})

test('rejects the wrong branch and confirmation', () => {
  assert.match(
    validateMigrationTarget({ ...valid, branch: 'feature/not-beta' }),
    /only from beta/,
  )
  assert.match(
    validateMigrationTarget({ ...valid, confirmation: 'yes' }),
    /must exactly match/,
  )
})

test('rejects a different project, missing password and missing expected ref', () => {
  assert.match(
    validateMigrationTarget({
      ...valid,
      databaseUrl: 'postgresql://postgres.otherproject:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',
    }),
    /does not target project/,
  )
  assert.match(
    validateMigrationTarget({
      ...valid,
      databaseUrl: 'postgresql://postgres.bvfowszswkvmiglwplrg@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',
    }),
    /does not contain a password/,
  )
  assert.match(
    validateMigrationTarget({ ...valid, expectedProjectRef: '' }),
    /missing or invalid/,
  )
})
