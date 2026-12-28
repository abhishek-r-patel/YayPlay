import assert from 'node:assert/strict'
import test from 'node:test'

import {
  INFRA_REGISTRATION_BRANCH,
  INFRA_REGISTRATION_FILES,
  isAllowedReleasePath,
} from './check-release-path.mjs'

const repository = 'abhishek-r-patel/YayPlay'

test('allows same-repository feature branches into beta', () => {
  assert.equal(
    isAllowedReleasePath({
      baseRef: 'beta',
      headRef: 'feature/yuno-beta-ready',
      baseRepository: repository,
      headRepository: repository,
    }),
    true,
  )
})

test('allows only beta into main', () => {
  assert.equal(
    isAllowedReleasePath({
      baseRef: 'main',
      headRef: 'beta',
      baseRepository: repository,
      headRepository: repository,
    }),
    true,
  )
  assert.equal(
    isAllowedReleasePath({
      baseRef: 'main',
      headRef: 'feature/yuno-beta-ready',
      baseRepository: repository,
      headRepository: repository,
    }),
    false,
  )
})

test('allows only a workflow-infrastructure diff from the registration branch into main', () => {
  assert.equal(isAllowedReleasePath({
    baseRef: 'main',
    headRef: INFRA_REGISTRATION_BRANCH,
    baseRepository: repository,
    headRepository: repository,
    changedFiles: [...INFRA_REGISTRATION_FILES],
  }), true)
  assert.equal(isAllowedReleasePath({
    baseRef: 'main',
    headRef: INFRA_REGISTRATION_BRANCH,
    baseRepository: repository,
    headRepository: repository,
    changedFiles: ['.github/workflows/migrate-testdb.yml', 'src/main.tsx'],
  }), false)
  assert.equal(isAllowedReleasePath({
    baseRef: 'main',
    headRef: 'feature/external',
    baseRepository: repository,
    headRepository: repository,
    changedFiles: [...INFRA_REGISTRATION_FILES],
  }), false)
})

test('rejects direct and forked release pull requests', () => {
  assert.equal(
    isAllowedReleasePath({
      baseRef: 'beta',
      headRef: 'main',
      baseRepository: repository,
      headRepository: repository,
    }),
    false,
  )
  assert.equal(
    isAllowedReleasePath({
      baseRef: 'beta',
      headRef: 'feature/external',
      baseRepository: repository,
      headRepository: 'external/YayPlay',
    }),
    false,
  )
})
