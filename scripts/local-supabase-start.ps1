<#
.SYNOPSIS
  Starts the local Supabase stack for YayPlay E2E testing without touching hosted yayplay-testdb.

.DESCRIPTION
  1. Adds Docker Desktop's default Windows install bin folder to PATH for this session if needed.
  2. Verifies Docker is running.
  3. Starts local Supabase services using supabase/config.jsonc.
  4. Enables pg_cron locally (without adding it to supabase/migrations/) so
     20261226000000_yayplay_cleanup_schedule.sql can run on fresh local DBs.
  5. Applies pending local migrations if startup hit a fresh-DB pg_cron error.

.PARAMETER Reset
  After enabling pg_cron, runs `supabase db reset --local --no-seed` to rebuild the local DB from scratch.
#>
[CmdletBinding()]
param(
  [switch]$Reset
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot

try {
  $dockerBin = 'C:\Users\abhis\AppData\Local\Programs\DockerDesktop\resources\bin'
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    if (Test-Path (Join-Path $dockerBin 'docker.exe')) {
      $env:PATH = "$dockerBin;$env:PATH"
      Write-Host "Added Docker Desktop bin to PATH for this session: $dockerBin" -ForegroundColor Cyan
    } else {
      throw "Docker CLI not found on PATH and not found at $dockerBin. Start or install Docker Desktop first."
    }
  }

  docker info *> $null
  if ($LASTEXITCODE -ne 0) {
    throw 'Docker daemon is not reachable. Start Docker Desktop and wait for it to report running, then re-run this script.'
  }

  $localSupabase = Join-Path $repoRoot 'node_modules\.bin\supabase.cmd'
  function Invoke-Supabase {
    param([string[]]$ArgsList)
    if (Test-Path $localSupabase) {
      & $localSupabase @ArgsList
    } else {
      & npx supabase @ArgsList
    }
  }

  $dbContainer = 'supabase_db_YayPlay'
  function Enable-LocalPgCron {
    $running = docker ps --filter "name=^/${dbContainer}$" --format '{{.Names}}'
    if (-not $running) {
      Write-Warning "Database container '$dbContainer' is not running yet; skipping pg_cron check."
      return $false
    }
    Write-Host "Ensuring pg_cron extension is enabled in local DB ($dbContainer)..." -ForegroundColor Cyan
    docker exec $dbContainer psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "create extension if not exists pg_cron with schema pg_catalog;" | Out-Host
    return ($LASTEXITCODE -eq 0)
  }

  Write-Host 'Starting local Supabase stack (never touches hosted yayplay-testdb)...' -ForegroundColor Green
  Invoke-Supabase @('start')
  $startExit = $LASTEXITCODE

  if ($startExit -ne 0) {
    Write-Warning "supabase start exited with code $startExit. Checking whether a fresh local DB needed pg_cron enabled before cleanup migration..."
    if (Enable-LocalPgCron) {
      Write-Host 'Applying local migrations after enabling pg_cron...' -ForegroundColor Cyan
      Invoke-Supabase @('migration', 'up', '--local')
      if ($LASTEXITCODE -ne 0) {
        throw "supabase migration up --local failed with exit code $LASTEXITCODE."
      }
      Write-Host 'Re-running supabase start to verify all local services are healthy...' -ForegroundColor Cyan
      Invoke-Supabase @('start')
      if ($LASTEXITCODE -ne 0) {
        throw "supabase start failed after enabling pg_cron (exit code $LASTEXITCODE)."
      }
    } else {
      throw "supabase start failed with exit code $startExit and local DB container was not available."
    }
  } else {
    [void](Enable-LocalPgCron)
  }

  if ($Reset) {
    Write-Host 'Resetting local DB (migrations + local state only)...' -ForegroundColor Cyan
    [void](Enable-LocalPgCron)
    Invoke-Supabase @('db', 'reset', '--local', '--no-seed')
    if ($LASTEXITCODE -ne 0) {
      throw "supabase db reset --local --no-seed failed with exit code $LASTEXITCODE."
    }
  }

  Write-Host ''
  Write-Host 'Local Supabase is ready for YayPlay E2E:' -ForegroundColor Green
  Write-Host '  API:    http://127.0.0.1:54321'
  Write-Host '  Studio: http://127.0.0.1:54323'
  Write-Host '  SMTP:   http://127.0.0.1:54324'
  Write-Host ''
  Write-Host 'Run local Playwright E2E with:' -ForegroundColor Cyan
  Write-Host '  $env:PLAYWRIGHT_BROWSERS_PATH = ''0''; npm run test:e2e:local'
} finally {
  Pop-Location
}
