import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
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

const migration = readFileSync(
  new URL('../supabase/migrations/20261228010000_yayplay_room_avatars.sql', import.meta.url),
  'utf8',
)
const avatarIds = readdirSync(new URL('../public/avatars/svg', import.meta.url))
  .filter((file) => file.endsWith('.svg'))
  .map((file) => file.slice(0, -4))
  .sort()

test('room avatars match the public SVG catalog and default to the legacy star', () => {
  assert.equal(avatarIds.length, 49)
  assert.equal(avatarIds[0], '01-cat')
  assert.equal(avatarIds.at(-1), '54-gem')

  for (const table of ['yay_members', 'yay_room_participants', 'yay_match_players']) {
    const column = migration.match(
      new RegExp(`alter table public\\.${table}\\s+add column avatar_id text(.+?);`, 's'),
    )?.[1]
    assert.ok(column, `${table} needs an avatar_id column`)
    assert.match(column, /not null default '08-star'/)
    const catalog = column.match(/check \(avatar_id in \((.+?)\)\s*\)/s)?.[1]
    assert.ok(catalog, `${table} needs an avatar catalog check`)
    assert.deepEqual(
      [...catalog.matchAll(/'(\d{2}-[a-z-]+)'/g)].map((match) => match[1]),
      avatarIds,
      `${table} must accept exactly the avatar catalog`,
    )
  }
})

test('v4 migration exposes the avatar-aware room contract without changing old responses', () => {
  assert.match(
    migration,
    /check \(contract_version in \(1, 2, 4\)\)/,
  )
  for (const signature of [
    /yay_create_room_v4\(\s*p_code text,\s*p_host_play boolean,\s*p_name text,\s*p_color text,\s*p_avatar_id text\s*\)/,
    /yay_join_room_v4\(\s*p_code text,\s*p_name text,\s*p_color text,\s*p_role text,\s*p_recovery_code text,\s*p_avatar_id text\s*\)/,
    /yay_join_display_v4\(p_code text\)/,
    /yay_recover_player_v4\(\s*p_code text,\s*p_recovery_code text,\s*p_new_recovery_code text\s*\)/,
    /yay_set_host_seat_v4\(\s*p_room_id uuid,\s*p_wanted boolean,\s*p_name text,\s*p_color text,\s*p_avatar_id text\s*\)/,
    /yay_members_v4\(p_room_id uuid\)/,
    /yay_start_game_v4\(p_room_id uuid, p_game_id text\)/,
    /yay_room_standings_v4\(p_room_id uuid\)/,
  ]) {
    assert.match(migration, signature)
  }
  assert.match(migration, /'contractVersion', 4/)
  assert.match(migration, /'avatarId', avatar_id/)
  assert.match(migration, /create function public\.yay_join_display_v4/)
  assert.match(migration, /'avatarId', '08-star'/)
  assert.match(migration, /yay_set_v2_write\(\);\s*delete from public\.yay_rooms[\s\S]*?perform public\.yay_set_v4_write\(\);\s*insert into public\.yay_rooms/)
  assert.doesNotMatch(migration, /create or replace function public\.yay_join_display\(/)
  assert.match(migration, /values \(v_match_id, v_participant\.id, v_player\.name, v_player\.color, v_player\.avatar_id\)/)
  assert.match(migration, /set user_id = v_player\.user_id, name = v_player\.name, color = v_player\.color,\s*avatar_id = v_player\.avatar_id/)
})

test('legacy operations continue on v2 and v4 rooms with original grants and paths', () => {
  for (const functionName of [
    'yay_heartbeat_v2',
    'yay_set_presence_v2',
    'yay_request_seat_v2',
    'yay_return_lobby_v2',
    'yay_close_room_v2',
    'yay_room_available_v2',
    'yay_disqualify_player_v3',
    'yay_settle_match_v3',
  ]) {
    const definition = migration.match(
      new RegExp(
        `create or replace function public\\.${functionName}\\b[\\s\\S]*?\\$\\$;`,
      ),
    )?.[0]
    assert.ok(definition, `${functionName} needs a forward-compatible replacement`)
    assert.match(definition, /contract_version in \(2, 4\)/)
    assert.match(definition, /security definer/)
    assert.match(definition, /set search_path = public, pg_temp/)
  }

  const v4Grant = migration.match(
    /grant execute on function([\s\S]*?)to authenticated;/,
  )?.[1]
  assert.ok(v4Grant)
  for (const functionName of [
    'yay_create_room_v4',
    'yay_join_room_v4',
    'yay_join_display_v4',
    'yay_recover_player_v4',
    'yay_set_host_seat_v4',
    'yay_members_v4',
    'yay_start_game_v4',
    'yay_room_standings_v4',
  ]) {
    assert.match(v4Grant, new RegExp(`public\\.${functionName}\\b`))
  }
})
