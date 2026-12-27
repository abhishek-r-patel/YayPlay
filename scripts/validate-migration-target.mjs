export function validateMigrationTarget({
  confirmation,
  databaseUrl,
  expectedConfirmation,
  expectedProjectRef,
  allowedBranch,
  branch,
}) {
  if (branch !== allowedBranch) {
    return `This migration may run only from ${allowedBranch}.`
  }

  if (confirmation !== expectedConfirmation) {
    return `Confirmation must exactly match ${expectedConfirmation}.`
  }

  if (!expectedProjectRef || !/^[a-z0-9]{15,32}$/.test(expectedProjectRef)) {
    return 'The expected Supabase project reference is missing or invalid.'
  }

  let url
  try {
    url = new URL(databaseUrl)
  } catch {
    return 'The database URL is missing or malformed.'
  }

  const hostProjectRef = url.hostname.match(
    /^(?:db\.)?([a-z0-9]+)\.supabase\.co$/,
  )?.[1]
  const usernameProjectRef = url.username.match(
    /^postgres\.([a-z0-9]+)$/,
  )?.[1]

  if (
    url.protocol !== 'postgresql:' ||
    (hostProjectRef ?? usernameProjectRef) !== expectedProjectRef
  ) {
    return `The database URL does not target project ${expectedProjectRef}.`
  }

  if (!url.password) {
    return 'The database URL does not contain a password.'
  }

  return null
}

if (process.argv[1]?.endsWith('validate-migration-target.mjs')) {
  const error = validateMigrationTarget({
    confirmation: process.env.MIGRATION_CONFIRMATION ?? '',
    databaseUrl: process.env.SUPABASE_DB_URL ?? '',
    expectedConfirmation: process.env.MIGRATION_EXPECTED_CONFIRMATION ?? '',
    expectedProjectRef: process.env.SUPABASE_PROJECT_REF ?? '',
    allowedBranch: process.env.MIGRATION_ALLOWED_BRANCH ?? '',
    branch: process.env.GITHUB_REF_NAME ?? '',
  })

  if (error) {
    console.error(error)
    process.exitCode = 1
  } else {
    console.log('Migration target and approval confirmation are valid.')
  }
}
