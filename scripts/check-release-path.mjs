import { execFileSync } from 'node:child_process'

export const INFRA_REGISTRATION_BRANCH = 'infra/register-beta-migration-workflow'
export const INFRA_REGISTRATION_FILES = new Set([
  '.github/workflows/ci.yml',
  '.github/workflows/codeql.yml',
  '.github/workflows/migrate-testdb.yml',
  'package.json',
  'scripts/check-release-path.mjs',
  'scripts/check-release-path.test.mjs',
  'scripts/validate-migration-target.mjs',
  'scripts/validate-migration-target.test.mjs',
  'scripts/validate-pending-migrations.mjs',
  'scripts/validate-pending-migrations.test.mjs',
])

export function isWorkflowRegistrationDiff(changedFiles) {
  return Array.isArray(changedFiles) && changedFiles.length > 0 &&
    changedFiles.every((file) => INFRA_REGISTRATION_FILES.has(file))
}

export function isAllowedReleasePath({
  baseRef,
  headRef,
  baseRepository,
  headRepository,
  changedFiles = null,
}) {
  if (
    !baseRef ||
    !headRef ||
    !baseRepository ||
    baseRepository !== headRepository
  ) {
    return false
  }

  if (baseRef === 'beta') {
    return /^feature\/.+/.test(headRef)
  }

  if (baseRef === 'main' && headRef === INFRA_REGISTRATION_BRANCH) {
    return isWorkflowRegistrationDiff(changedFiles)
  }

  return baseRef === 'main' && headRef === 'beta'
}

if (process.argv[1]?.endsWith('check-release-path.mjs')) {
  const baseRef = process.env.RELEASE_BASE_REF ?? ''
  const headRef = process.env.RELEASE_HEAD_REF ?? ''
  let changedFiles = null
  if (baseRef === 'main' && headRef === INFRA_REGISTRATION_BRANCH) {
    changedFiles = execFileSync(
      'git',
      ['diff', '--name-only', `origin/${baseRef}...HEAD`],
      { encoding: 'utf8' },
    ).trim().split('\n').filter(Boolean)
  }
  const allowed = isAllowedReleasePath({
    baseRef,
    headRef,
    baseRepository: process.env.RELEASE_REPOSITORY ?? '',
    headRepository: process.env.RELEASE_HEAD_REPOSITORY ?? '',
    changedFiles,
  })

  if (!allowed) {
    console.error(
      'Release PR source is not allowed: use a same-repository feature branch for beta, or beta for main.',
    )
    process.exitCode = 1
  } else {
    console.log('Release PR source is allowed.')
  }
}
