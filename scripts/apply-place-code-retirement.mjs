import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { validateMigrationTarget } from './validate-migration-target.mjs'

const retirement = '20270116000000_yayplay_v24_retire_place_codes.sql'

export function stageRetirementMigration(migrationsDirectory, workdir, confirmation) {
  if (confirmation !== 'retire-place-codes') {
    throw new Error('Confirm that all old beta/testdb clients retired before applying v24.')
  }
  const source = readFileSync(path.join(migrationsDirectory, retirement), 'utf8')
  if (!/^begin;\r?\n/.test(source)) {
    throw new Error('The reviewed retirement migration must begin with its transaction.')
  }
  const stagedDirectory = path.join(workdir, 'supabase', 'migrations')
  mkdirSync(path.join(workdir, 'supabase'), { recursive: true })
  cpSync(migrationsDirectory, stagedDirectory, { recursive: true, force: false, errorOnExist: true })
  writeFileSync(path.join(workdir, 'supabase', 'config.toml'), 'project_id = "yayplay-retirement"\n')
  // Hosted connections may discard startup options; set the approved guard inside the transaction.
  writeFileSync(path.join(stagedDirectory, retirement), source.replace(/^begin;\r?\n/,
    "begin;\nset local yayplay.retire_place_codes = 'confirmed-old-clients-retired';\n"))
}

if (process.argv[1]?.endsWith('apply-place-code-retirement.mjs')) {
  const error = validateMigrationTarget({
    confirmation: process.env.MIGRATION_CONFIRMATION ?? '',
    databaseUrl: process.env.SUPABASE_DB_URL ?? '',
    expectedConfirmation: 'migrate-testdb',
    expectedProjectRef: 'bvfowszswkvmiglwplrg',
    allowedBranch: 'beta',
    branch: process.env.GITHUB_REF_NAME ?? '',
  })
  if (error) throw new Error(error)
  const workdir = mkdtempSync(path.join(tmpdir(), 'yayplay-retirement-'))
  try {
    stageRetirementMigration(path.resolve('supabase', 'migrations'), workdir,
      process.env.RETIREMENT_CONFIRMATION ?? '')
    const result = spawnSync(process.execPath, [
      path.resolve('node_modules', 'supabase', 'dist', 'supabase.js'), 'db', 'push',
      `--remote=${process.env.SUPABASE_DB_URL}`, '--yes', '--skip-vault', '--workdir', workdir,
    ], { stdio: 'inherit' })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  } finally {
    rmSync(workdir, { recursive: true, force: false })
  }
}
