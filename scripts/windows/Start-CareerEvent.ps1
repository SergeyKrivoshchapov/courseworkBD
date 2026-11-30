$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function New-Password {
    $buffer = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($buffer) } finally { $rng.Dispose() }
    return 'Ce1_' + [Convert]::ToBase64String($buffer).TrimEnd('=').Replace('+', 'a').Replace('/', 'b')
}

function Invoke-Checked([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command ended with exit code $LASTEXITCODE." }
}

$native = Test-Path 'pgsql\bin\initdb.exe'
if (-not $native -and -not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Add the official PostgreSQL 17 pgsql folder here, or start Docker Desktop. See README-WINDOWS.txt.'
}

if (-not (Test-Path '.env')) {
    $port = if ($native) { '15433' } else { '5433' }
    @(
        'POSTGRES_PASSWORD=' + (New-Password)
        'CAREER_DB_PORT=' + $port
    ) | Set-Content -Encoding ascii '.env'
}

Get-Content '.env' | ForEach-Object {
    if ($_ -match '^(POSTGRES_PASSWORD|CAREER_DB_PORT)=(.+)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
    }
}
foreach ($key in @('POSTGRES_PASSWORD')) {
    if ([Environment]::GetEnvironmentVariable($key).Length -lt 10) { throw "Set $key in .env." }
}
if (-not $env:CAREER_DB_PORT) { $env:CAREER_DB_PORT = '5433' }

$passwordCheck = "SELECT rolpassword IS NULL FROM pg_authid WHERE rolname='manager_user'"
if ($native) {
    $bin = Join-Path $PSScriptRoot 'pgsql\bin'
    $base = Join-Path $env:LOCALAPPDATA 'CareerEventDemo'
    $data = Join-Path $base 'database'
    $log = Join-Path $base 'postgres.log'
    New-Item -ItemType Directory -Force $base | Out-Null
    if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
        $pwfile = [System.IO.Path]::GetTempFileName()
        try {
            Set-Content -Encoding ascii -Path $pwfile -Value $env:POSTGRES_PASSWORD
            Invoke-Checked "$bin\initdb.exe" @('-D', $data, '-U', 'postgres', '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C', '--locale-provider=icu', '--icu-locale=ru-RU', "--pwfile=$pwfile")
        } finally { Remove-Item $pwfile -ErrorAction SilentlyContinue }
    }
    & "$bin\pg_ctl.exe" status -D $data | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Checked "$bin\pg_ctl.exe" @('start', '-D', $data, '-l', $log, '-o', "-p $env:CAREER_DB_PORT -h 127.0.0.1", '-w')
    }
    $env:PGPASSWORD = $env:POSTGRES_PASSWORD
    $env:PGCLIENTENCODING = 'UTF8'
    $connection = @('-h', '127.0.0.1', '-p', $env:CAREER_DB_PORT, '-U', 'postgres', '-w')
    try {
        $ready = & "$bin\psql.exe" @connection -d postgres -X -At -c "SELECT 1 FROM pg_database WHERE datname='career_event_db'"
        if ($LASTEXITCODE -ne 0) { throw "PostgreSQL connection failed. Details: $log" }
        if ($ready -ne '1') {
            Invoke-Checked "$bin\createdb.exe" ($connection + @('career_event_db'))
        }
        $installed = & "$bin\psql.exe" @connection -d career_event_db -X -At -c "SELECT to_regprocedure('app_meta.session_role()') IS NOT NULL"
        if ($LASTEXITCODE -ne 0) { throw 'Cannot check database schema.' }
        $complete = Join-Path $base 'setup-complete'
        if ($installed -ne 't' -or -not (Test-Path $complete)) {
            $scripts = @('types','schema','functions','read_models','data','roles','bootstrap_app')
            $existing = & "$bin\psql.exe" @connection -d career_event_db -X -At -c "SELECT to_regclass('public.city') IS NOT NULL"
            if ($LASTEXITCODE -ne 0) { throw 'Cannot check existing tables.' }
            if ($installed -eq 't') { $scripts = @() }
            elseif ($existing -eq 't') { throw 'Existing database is incomplete. See README-WINDOWS.txt before resetting the local demo.' }
            foreach ($script in $scripts) {
                Invoke-Checked "$bin\psql.exe" ($connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1','-f',"sql\$script.sql"))
            }
            New-Item -ItemType File -Force $complete | Out-Null
        }
        Invoke-Checked "$bin\psql.exe" ($connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1','-f','sql\upgrade_physical_model.sql'))
        $psqlArgs = $connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1')
        Invoke-Checked "$bin\psql.exe" ($psqlArgs + @('-f','sql\authentication.sql'))
        $needsPassword = & "$bin\psql.exe" @psqlArgs -Atc $passwordCheck
        if ($LASTEXITCODE -ne 0) { throw 'Cannot check the manager account.' }
        if ($needsPassword -eq 't') {
            Write-Host 'Set a password for manager_user.'
            Invoke-Checked "$bin\psql.exe" ($psqlArgs + @('-c',"SET password_encryption = 'scram-sha-256'",'-c','\password manager_user'))
        }
    } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
} else {
    Invoke-Checked 'docker' @('compose','up','-d','--wait')
    Invoke-Checked 'docker' @('compose','exec','-T','postgres','psql','-U','postgres','-d','career_event_db','-X','-v','ON_ERROR_STOP=1','-f','/opt/career/sql/upgrade_physical_model.sql')
    $dockerPSQL = @('compose','exec')
    $psqlArgs = @('postgres','psql','-U','postgres','-d','career_event_db','-X','-v','ON_ERROR_STOP=1')
    Invoke-Checked 'docker' ($dockerPSQL + @('-T') + $psqlArgs + @('-f','/opt/career/sql/authentication.sql'))
    $needsPassword = & docker @dockerPSQL -T @psqlArgs -Atc $passwordCheck
    if ($LASTEXITCODE -ne 0) { throw 'Cannot check the manager account.' }
    if ($needsPassword -eq 't') {
        Write-Host 'Set a password for manager_user.'
        Invoke-Checked 'docker' ($dockerPSQL + $psqlArgs + @('-c',"SET password_encryption = 'scram-sha-256'",'-c','\password manager_user'))
    }
}

Write-Host "Login: manager_user"
Remove-Item Env:POSTGRES_PASSWORD -ErrorAction SilentlyContinue
Start-Process -FilePath (Join-Path $PSScriptRoot 'CareerEvent.exe') -WorkingDirectory $PSScriptRoot
