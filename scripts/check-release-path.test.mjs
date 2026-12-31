import assert from 'node:assert/strict'
import test from 'node:test'

import { isAllowedReleasePath } from './check-release-path.mjs'

const repository = 'abhishek-r-patel/YayPlay'

test('allows same-repository conventional branches into beta', () => {
  for (const headRef of [
    'feature/yuno-beta-ready',
    'fix/greptile-pr26-findings',
    'docs/update-rules',
    'chore/bump-deps',
    'refactor/turn-strip',
    'test/host-play-bridge',
    'perf/cache-die-textures',
    'ci/release-path',
    'hotfix/urgent-fix',
    'style/button-spacing',
  ]) {
    assert.equal(
      isAllowedReleasePath({
        baseRef: 'beta',
        headRef,
        baseRepository: repository,
        headRepository: repository,
      }),
      true,
    )
  }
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
