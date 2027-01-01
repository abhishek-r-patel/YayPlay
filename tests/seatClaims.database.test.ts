import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { stageRetirementMigration } from '../scripts/apply-place-code-retirement.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bin = (name: string) => {
  const command = name === 'psql' ? 'psql.exe' : `${name}.exe`
  const result = spawnSync('where.exe', [command], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`${command} must be on PATH for local database tests`)
  return result.stdout.trim().split(/\r?\n/)[0]!
}

const initdb = bin('initdb')
const pgCtl = bin('pg_ctl')
const psql = bin('psql')
const clusterPath = path.join(root, 'tests', `.seat-claims-pg-${process.pid}-${randomUUID()}`)
const retirement = '20270116000000_yayplay_v24_retire_place_codes.sql'
const profilePermissions = '20270117000000_yayplay_v25_profile_table_permissions.sql'
let port = 0
let started = false

function command(executable: string, args: string[], expectedStatus = 0) {
  const result = spawnSync(executable, args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    windowsHide: true,
  })
  if (result.error) throw result.error
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  if (result.status !== expectedStatus) {
    throw new Error(`${path.basename(executable)} exited ${result.status}; expected ${expectedStatus}\n${output}`)
  }
  return output
}

function commandAsync(executable: string, args: string[], ignoreOutput = false) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: root, windowsHide: true, stdio: ignoreOutput ? 'ignore' : 'pipe',
    })
    let output = ''
    child.stdout?.setEncoding('utf8').on('data', (chunk: string) => { output += chunk })
    child.stderr?.setEncoding('utf8').on('data', (chunk: string) => { output += chunk })
    child.once('error', reject)
    child.once('close', (status) => {
      if (status !== 0) reject(new Error(`${path.basename(executable)} exited ${status}\n${output}`))
      else resolve(output)
    })
  })
}

function psqlArgs(extra: string[] = []) {
  return ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', String(port),
    '-U', 'postgres', '-d', 'postgres', ...extra]
}

function sql(statement: string) {
  return command(psql, psqlArgs(['-At', '-c', statement]))
}

async function availablePort() {
  const server = net.createServer()
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Could not reserve a loopback port')
  const selected = address.port
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  return selected
}

async function waitForSleepingSession(marker: string) {
  for (let attempts = 0; attempts < 80; attempts++) {
    const active = sql(`select exists (
      select 1 from pg_stat_activity where pid <> pg_backend_pid()
        and wait_event = 'PgSleep' and query like '%${marker}%'
    )`).trim()
    if (active === 't') return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error(`Concurrent test session ${marker} did not reach its synchronization point`)
}

function syntheticHostSession(claimId: string) {
  const hostId = '00000000-0000-0000-0000-000000000001'
  const roomId = '10000000-0000-0000-0000-000000000004'
  return `select public.test_auth('${hostId}');
    set role authenticated;
    select public.yay_answer_seat_claim_v23(
      '${roomId}', '${claimId}', true
    )->>'status';`
}

beforeAll(async () => {
  if (existsSync(clusterPath)) throw new Error(`Refusing to overwrite existing cluster path ${clusterPath}`)
  mkdirSync(clusterPath)
  port = await availablePort()
  await commandAsync(initdb, ['-D', clusterPath, '--auth=trust', '--username=postgres', '--no-locale', '--encoding=UTF8'])
  await commandAsync(pgCtl, ['-D', clusterPath, '-o',
    `-h 127.0.0.1 -p ${port} -c allow_system_table_mods=on`,
    '-l', path.join(clusterPath, 'postgres.log'), '-w', 'start'], true)
  started = true
  await commandAsync(psql, psqlArgs(['-f', path.join(root, 'tests', 'seatClaims.setup.sql')]))
  const migrations = readdirSync(path.join(root, 'supabase', 'migrations'))
    .filter((name) => name.endsWith('.sql') && name !== retirement && name !== profilePermissions)
    .sort()
  for (const migration of migrations) {
    await commandAsync(psql, psqlArgs(['-f', path.join(root, 'supabase', 'migrations', migration)]))
  }
}, 360_000)

afterAll(() => {
  if (started) command(pgCtl, ['-D', clusterPath, '-m', 'fast', '-w', 'stop'])
  if (existsSync(clusterPath)) rmSync(clusterPath, { recursive: true, force: false })
}, 30_000)

describe('local PostgreSQL v23 seat claims', () => {
  it('applies real migrations and verifies RLS/privileges and claim rules', async () => {
    command(psql, psqlArgs(['-f', path.join(root, 'tests', 'seatClaims.sql')]))

    const directRead = command(psql, psqlArgs([
      '-c', 'set role authenticated; select * from public.yay_seat_claims limit 1;',
    ]), 1)
    expect(directRead).toMatch(/permission denied/i)

    const claim26 = sql(`select id from public.yay_seat_claims
      where room_id = '10000000-0000-0000-0000-000000000004'
        and asking_user_id = '00000000-0000-0000-0000-000000000026' and status = 'pending'`).trim()
    const claim27 = sql(`select id from public.yay_seat_claims
      where room_id = '10000000-0000-0000-0000-000000000004'
        and asking_user_id = '00000000-0000-0000-0000-000000000027' and status = 'pending'`).trim()
    const holdingRoom = commandAsync(psql, psqlArgs(['-c', `begin;
      select id from public.yay_rooms where id = '10000000-0000-0000-0000-000000000004' for update;
      select pg_sleep(3); -- race_room_barrier
      commit`]))
    await waitForSleepingSession('race_room_barrier')
    const simultaneous = await Promise.all([
      commandAsync(psql, psqlArgs(['-At', '-c', syntheticHostSession(claim26)])),
      commandAsync(psql, psqlArgs(['-At', '-c', syntheticHostSession(claim27)])),
    ])
    await holdingRoom
    expect(simultaneous).toHaveLength(2)
    const race = sql(`select
      count(*) filter (where status = 'approved') || ':' ||
      count(*) filter (where status = 'cancelled')
      from public.yay_seat_claims
      where room_id = '10000000-0000-0000-0000-000000000004'
        and player_id = '00000000-0000-0000-0000-000000000025'
        and asking_user_id in (
          '00000000-0000-0000-0000-000000000026',
          '00000000-0000-0000-0000-000000000027'
        )`)
    expect(race.trim()).toBe('1:1')
    const winner = sql(`select user_id from public.yay_members
      where room_id = '10000000-0000-0000-0000-000000000004'
        and ('00000000-0000-0000-0000-000000000025' = any(recovery_lineage))`)
    expect([
      '00000000-0000-0000-0000-000000000026',
      '00000000-0000-0000-0000-000000000027',
    ]).toContain(winner.trim())

    const repeat = sql(`select public.test_auth('00000000-0000-0000-0000-000000000001');
      select public.yay_answer_seat_claim_v23(
        '10000000-0000-0000-0000-000000000004',
        (select id from public.yay_seat_claims
         where room_id = '10000000-0000-0000-0000-000000000004'
           and asking_user_id = '${winner.trim()}'),
        true
      )->>'status'`)
    expect(repeat.trim().endsWith('approved')).toBe(true)

    sql(`insert into public.yay_rooms(id,code,host_id,phase,contract_version)
      values ('10000000-0000-0000-0000-000000000007','WXY789',
        '00000000-0000-0000-0000-000000000007','lobby',4);
      insert into public.yay_members(room_id,user_id,name,color,role,requested_role,
        connected,recovery_verifier) values (
        '10000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000040',
        'Owner first','#123456','player','player',false,
        extensions.crypt('ABCDEFGH',extensions.gen_salt('bf',4)))`)
    const pending = sql(`select public.test_auth('00000000-0000-0000-0000-000000000041');
      set role authenticated;
      select public.yay_request_seat_v23('WXY789','00000000-0000-0000-0000-000000000040')->>'id'`).trim()
    const ownerJoining = commandAsync(psql, psqlArgs(['-c', `begin;
      select public.test_auth('00000000-0000-0000-0000-000000000040');
      set role authenticated;
      select public.yay_join_room_v4('WXY789','Owner first','#123456','player','ABCDEFGH','08-star');
      select pg_sleep(3); -- old_owner_barrier
      commit`]))
    await waitForSleepingSession('old_owner_barrier')
    const oldOwnerResult = await commandAsync(psql, psqlArgs(['-At', '-c', `
      select public.test_auth('00000000-0000-0000-0000-000000000007');
      set role authenticated;
      select public.yay_answer_seat_claim_v23(
        '10000000-0000-0000-0000-000000000007','${pending}',true)->>'status'`]))
    await ownerJoining
    expect(oldOwnerResult.trim()).toBe('cancelled')
    expect(sql(`select connected from public.yay_members
      where room_id = '10000000-0000-0000-0000-000000000007'
        and user_id = '00000000-0000-0000-0000-000000000040'`).trim()).toBe('t')

    sql(`insert into public.yay_rooms(id,code,host_id,phase,contract_version)
      values ('10000000-0000-0000-0000-000000000008','ABC567',
        '00000000-0000-0000-0000-000000000007','lobby',2);
      insert into public.yay_members(room_id,user_id,name,color,role,requested_role,connected)
        values ('10000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000042',
          'V2 owner','#123456','player','player',false)`)
    const pendingV2 = sql(`select public.test_auth('00000000-0000-0000-0000-000000000043');
      set role authenticated;
      select public.yay_request_seat_v23('ABC567','00000000-0000-0000-0000-000000000042')->>'id'`).trim()
    const ownerJoiningV2 = commandAsync(psql, psqlArgs(['-c', `begin;
      select public.test_auth('00000000-0000-0000-0000-000000000042');
      set role authenticated;
      select public.yay_join_room_v2('ABC567','V2 owner','#123456','player');
      select pg_sleep(3); -- old_v2_owner_barrier
      commit`]))
    await waitForSleepingSession('old_v2_owner_barrier')
    const v2OwnerResult = await commandAsync(psql, psqlArgs(['-At', '-c', `
      select public.test_auth('00000000-0000-0000-0000-000000000007');
      set role authenticated;
      select public.yay_answer_seat_claim_v23(
        '10000000-0000-0000-0000-000000000008','${pendingV2}',true)->>'status'`]))
    await ownerJoiningV2
    expect(v2OwnerResult.trim()).toBe('cancelled')
    expect(sql(`select connected from public.yay_members
      where room_id = '10000000-0000-0000-0000-000000000008'
        and user_id = '00000000-0000-0000-0000-000000000042'`).trim()).toBe('t')
  }, 80_000)

  it('guards the opt-in v24 retirement and keeps joining without a place code', () => {
    sql('create database seat_claims_prerequisite')
    const missingV23 = command(psql, psqlArgs([
      '-d', 'seat_claims_prerequisite',
      '-c', "select set_config('yayplay.retire_place_codes','confirmed-old-clients-retired',false)",
      '-f', path.join(root, 'supabase', 'migrations', retirement),
    ]), 3)
    expect(missingV23).toMatch(/Apply v23 seat claims/i)

    const beforeGuard = sql(`select coalesce(string_agg(user_id::text || ':' || recovery_verifier,
      ',' order by room_id, user_id), '') from public.yay_members
      where recovery_verifier is not null`).trim()
    expect(beforeGuard).not.toBe('')
    const guarded = command(psql, psqlArgs([
      '-c', "select set_config('yayplay.retire_place_codes','not-confirmed',false)",
      '-f', path.join(root, 'supabase', 'migrations', retirement),
    ]), 3)
    expect(guarded).toMatch(/confirmed-old-clients-retired/i)
    expect(sql(`select coalesce(string_agg(user_id::text || ':' || recovery_verifier,
      ',' order by room_id, user_id), '') from public.yay_members
      where recovery_verifier is not null`).trim()).toBe(beforeGuard)
    expect(sql(`select has_function_privilege(
      'authenticated','public.yay_recover_player_v4(text,text,text)','execute')`).trim()).toBe('t')
    const missingProfileGrant = command(psql, psqlArgs([
      '-c', `begin; select public.test_auth('00000000-0000-0000-0000-000000000100', false);
        set local role authenticated;
        update public.yay_profiles set alias = 'Permission check'
          where user_id = '00000000-0000-0000-0000-000000000100'; rollback;`,
    ]), 1)
    expect(missingProfileGrant).toMatch(/permission denied for table yay_profiles/i)

    const migrationRoot = path.join(clusterPath, 'retirement-cli')
    const migrationSource = path.join(clusterPath, 'retirement-source')
    mkdirSync(migrationSource)
    const sourcePath = path.join(root, 'supabase', 'migrations', retirement)
    const reviewedSql = readFileSync(sourcePath, 'utf8')
    copyFileSync(sourcePath, path.join(migrationSource, retirement))
    copyFileSync(path.join(root, 'supabase', 'migrations', profilePermissions),
      path.join(migrationSource, profilePermissions))
    expect(() => stageRetirementMigration(migrationSource, migrationRoot, 'not-confirmed'))
      .toThrow(/Confirm that all old beta\/testdb clients retired/)
    expect(existsSync(migrationRoot)).toBe(false)
    stageRetirementMigration(migrationSource, migrationRoot, 'retire-place-codes')
    expect(readFileSync(sourcePath, 'utf8')).toBe(reviewedSql)
    const target = new URL(`postgresql://postgres@127.0.0.1:${port}/postgres?sslmode=disable`)
    command(process.execPath, [
      path.join(root, 'node_modules', 'supabase', 'dist', 'supabase.js'),
      'db', 'push', `--remote=${target.href}`, '--yes', '--skip-vault', '--workdir', migrationRoot,
    ])
    expect(sql(`select version from supabase_migrations.schema_migrations
      where version = '20270116000000'`).trim()).toBe('20270116000000')
    expect(sql(`select version from supabase_migrations.schema_migrations
      where version = '20270117000000'`).trim()).toBe('20270117000000')

    expect(sql('select count(*) from public.yay_members where recovery_verifier is not null').trim()).toBe('0')
    expect(sql(`select not has_function_privilege(
      'authenticated','public.yay_recover_player_v4(text,text,text)','execute')
      and not has_function_privilege(
      'authenticated','public.yay_recover_player_v3(text,text,text)','execute')
      and not has_function_privilege(
      'authenticated','public.yay_join_room_v2(text,text,text,text)','execute')
      and not has_function_privilege(
      'authenticated','public.yay_join_room_v3(text,text,text,text,text)','execute')
      and not has_function_privilege(
      'authenticated','public.yay_join_room_v4(text,text,text,text,text,text)','execute')`).trim()).toBe('t')

    const legacyCall = command(psql, psqlArgs([
      '-c', `select public.test_auth('00000000-0000-0000-0000-000000000030');
        set role authenticated;
        select public.yay_recover_player_v4('DEF345','ABCDEFGH','BCDEFGHJ');`,
    ]), 1)
    expect(legacyCall).toMatch(/permission denied/i)
    const legacyV2Call = command(psql, psqlArgs([
      '-c', `select public.test_auth('00000000-0000-0000-0000-000000000030');
        set role authenticated;
        select public.yay_join_room_v2('DEF345','Old v2','#123ABC','player');`,
    ]), 1)
    expect(legacyV2Call).toMatch(/permission denied/i)
    const retiredVerifier = command(psql, psqlArgs([
      '-c', `update public.yay_members set recovery_verifier = 'old-request'
        where room_id = '10000000-0000-0000-0000-000000000002';`,
    ]), 1)
    expect(retiredVerifier).toMatch(/yay_no_place_code_verifier_v24/i)

    const v4Join = sql(`select public.test_auth('00000000-0000-0000-0000-000000000030');
      select public.yay_join_room_v23('DEF345','Fresh v4','#123ABC','player','08-star')->>'recoveryCode'`)
    expect(v4Join.trim()).toBe('')
    expect(sql(`select recovery_verifier is null from public.yay_members
      where room_id = '10000000-0000-0000-0000-000000000002'
        and user_id = '00000000-0000-0000-0000-000000000030'`).trim()).toBe('t')

    sql(`insert into public.yay_rooms(id,code,host_id,phase,contract_version,locked)
      values ('10000000-0000-0000-0000-000000000006','MNP678',
        '00000000-0000-0000-0000-000000000007','lobby',2,false)`)
    const v2Join = sql(`select public.test_auth('00000000-0000-0000-0000-000000000031');
      select public.yay_join_room_v23('MNP678','Fresh v2','#456ABC','player','08-star')->>'recoveryCode'`)
    expect(v2Join.trim()).toBe('')
    expect(sql(`select recovery_verifier is null from public.yay_members
      where room_id = '10000000-0000-0000-0000-000000000006'
        and user_id = '00000000-0000-0000-0000-000000000031'`).trim()).toBe('t')
    sql(`update public.yay_members set disqualified = true
      where room_id = '10000000-0000-0000-0000-000000000006'
        and user_id = '00000000-0000-0000-0000-000000000031'`)
    const disqualifiedJoin = command(psql, psqlArgs([
      '-c', `select public.test_auth('00000000-0000-0000-0000-000000000031');
        set role authenticated;
        select public.yay_join_room_v23('MNP678','Fresh v2','#456ABC','player','08-star');`,
    ]), 1)
    expect(disqualifiedJoin).toMatch(/disqualified/i)

    sql(`select public.test_auth('00000000-0000-0000-0000-000000000007');
      select public.yay_set_presence_v2('10000000-0000-0000-0000-000000000002',
        '00000000-0000-0000-0000-000000000030', false)`)
    const requested = sql(`select public.test_auth('00000000-0000-0000-0000-000000000032');
      set role authenticated;
      select public.yay_request_seat_v23('DEF345','00000000-0000-0000-0000-000000000030')->>'id'`).trim()
    const approved = sql(`select public.test_auth('00000000-0000-0000-0000-000000000007');
      set role authenticated;
      select public.yay_answer_seat_claim_v23(
        '10000000-0000-0000-0000-000000000002','${requested}',true)->>'status'`).trim()
    expect(approved).toBe('approved')
    const result = sql(`select public.test_auth('00000000-0000-0000-0000-000000000032');
      set role authenticated;
      select public.yay_check_seat_claim_v23('${requested}')`)
    const claim = JSON.parse(result.trim()) as {
      status: string
      result: { participant: { playerId: string; contractVersion: number }; room: { contractVersion: number } }
    }
    expect(claim.status).toBe('approved')
    expect(claim.result.participant.playerId).toBe('00000000-0000-0000-0000-000000000032')
    expect(claim.result.participant.contractVersion).toBe(claim.result.room.contractVersion)
    expect(result).not.toContain('recoveryCode')
    expect(sql('select count(*) from public.yay_members where recovery_verifier is not null').trim()).toBe('0')
    const profilesBefore = sql('select count(*) from public.yay_profiles').trim()
    const unapprovedHistory = command(psql, psqlArgs([
      '-v', 'testdb_verification=not-confirmed',
      '-f', path.join(root, 'tests', 'profileHistory.sql'),
    ]), 3)
    expect(unapprovedHistory).toMatch(/Confirm the disposable testdb/)
    expect(sql('select count(*) from public.yay_profiles').trim()).toBe(profilesBefore)
    const history = command(psql, psqlArgs([
      '-v', 'testdb_verification=approved-disposable-testdb',
      '-f', path.join(root, 'tests', 'profileHistory.sql'),
    ]))
    expect(history).toContain('Profile history checks passed')
    expect(sql('select count(*) from public.yay_profiles').trim()).toBe(profilesBefore)
  }, 60_000)
})
