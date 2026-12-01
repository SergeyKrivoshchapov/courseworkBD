@echo off
setlocal
set "CAREER_SCRIPT=%~f0"
set "CAREER_ROOT=%~dp0"
set "CAREER_DEMO_DATA=%~1"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $s=[IO.File]::ReadAllText($env:CAREER_SCRIPT); $m=[regex]::Match($s,'(?m)^:powershell\r?$'); try { & ([scriptblock]::Create($s.Substring($m.Index+$m.Length))); exit 0 } catch { Write-Host $_ -ForegroundColor Red; exit 1 }"
set "CAREER_EXIT=%errorlevel%"
if not "%CAREER_EXIT%"=="0" pause
exit /b %CAREER_EXIT%
:powershell
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64') {
    throw 'Windows x64 is required.'
}

$root = $env:CAREER_ROOT
$base = Join-Path $env:LOCALAPPDATA 'CareerEventDemo'
$tools = Join-Path $base 'tools'
New-Item -ItemType Directory -Force $tools | Out-Null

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


function Get-Archive([string]$Url, [string]$Directory, [string]$Entry) {
    $target = Join-Path $tools $Directory
    if (Test-Path (Join-Path $target $Entry)) { return $target }
    $stage = $target + '.partial'
    $archive = $target + '.zip'
    Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Downloading $Directory ..."
    try {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $archive
        Expand-Archive -LiteralPath $archive -DestinationPath $stage -Force
        if (-not (Test-Path (Join-Path $stage $Entry))) { throw "Invalid archive: $Directory." }
        Remove-Item -LiteralPath $target -Recurse -Force -ErrorAction SilentlyContinue
        Move-Item -LiteralPath $stage -Destination $target
    } finally {
        Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue
    }
    return $target
}

function Install-Runtime([string]$Url, [string]$Name, [string[]]$Arguments) {
    $installer = Join-Path $tools "$Name.exe"
    Write-Host "Installing $Name ..."
    Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $installer
    if ((Get-AuthenticodeSignature -FilePath $installer).Status -ne 'Valid') {
        throw "Cannot verify the signature of $Name."
    }
    $process = Start-Process -FilePath $installer -ArgumentList $Arguments -Wait -PassThru
    if ($process.ExitCode -notin @(0, 1638, 3010)) { throw "$Name installer returned $($process.ExitCode)." }
    if ($process.ExitCode -eq 3010) { throw 'Restart Windows, then run this file again.' }
    Remove-Item -LiteralPath $installer
}

$lock = [IO.File]::Open((Join-Path $base 'launcher.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
$startedDatabase = $false
try {
    $product = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    $edgePaths = @(
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$product"
        "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$product"
        "HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$product"
    )
    $version = $edgePaths | ForEach-Object { (Get-ItemProperty -LiteralPath $_ -Name pv -ErrorAction SilentlyContinue).pv } |
        Where-Object { $_ -and $_ -ne '0.0.0.0' }
    if (-not $version) {
        Install-Runtime 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' 'WebView2' @('/silent', '/install')
    }
    if (-not (Test-Path "$env:WINDIR\System32\vcruntime140.dll") -or
        -not (Test-Path "$env:WINDIR\System32\msvcp140.dll")) {
        Install-Runtime 'https://aka.ms/vs/17/release/vc_redist.x64.exe' 'Visual C++ Runtime' @('/install', '/quiet', '/norestart')
    }

    $app = $root
    $source = $root
    if ((Test-Path (Join-Path $root 'go.work')) -or -not (Test-Path (Join-Path $root 'CareerEvent.exe'))) {
        if (-not (Test-Path (Join-Path $source 'go.work'))) {
            $sourceCache = 'source-' + (Get-FileHash -LiteralPath $env:CAREER_SCRIPT -Algorithm SHA256).Hash.Substring(0,12)
            $snapshot = Get-Archive 'https://codeload.github.com/SergeyKrivoshchapov/courseworkBD/zip/refs/heads/codex/coursework-final' $sourceCache 'courseworkBD-codex-coursework-final\go.work'
            $source = Join-Path $snapshot 'courseworkBD-codex-coursework-final'
        }
        $app = Join-Path $base 'app'
        $modules = Join-Path $app 'plugins'
        New-Item -ItemType Directory -Force $modules | Out-Null
        $go = Get-Archive 'https://go.dev/dl/go1.24.13.windows-amd64.zip' 'go-1.24.13' 'go\bin\go.exe'
        $nodeName = 'node-v22.22.0-win-x64'
        $node = Get-Archive "https://nodejs.org/dist/v22.22.0/$nodeName.zip" $nodeName "$nodeName\node.exe"
        $clangName = 'llvm-mingw-20261117-ucrt-x86_64'
        $clang = Get-Archive "https://github.com/mstorsjo/llvm-mingw/releases/download/20261117/$clangName.zip" $clangName "$clangName\bin\x86_64-w64-mingw32-clang.exe"
        $env:Path = "$go\go\bin;$node\$nodeName;$clang\$clangName\bin;$env:Path"
        $env:GOOS = 'windows'
        $env:GOARCH = 'amd64'
        $env:CC = 'x86_64-w64-mingw32-clang'
        Set-Location -LiteralPath $source
        Write-Host 'Building the application ...'
        Invoke-Checked 'npm.cmd' @('--prefix', 'desktop/frontend', 'ci')
        Invoke-Checked 'npm.cmd' @('--prefix', 'desktop/frontend', 'run', 'build')
        $env:CGO_ENABLED = '1'
        foreach ($module in @('tables', 'references', 'documents', 'utilities', 'analytics')) {
            Invoke-Checked 'go.exe' @('build', '-trimpath', '-buildmode=c-shared', '-ldflags', '-s -w', '-o', "$modules\$module.dll", "./plugins/$module")
            Remove-Item -LiteralPath "$modules\$module.h"
        }
        $env:CGO_ENABLED = '0'
        Set-Location -LiteralPath (Join-Path $source 'desktop')
        Invoke-Checked 'go.exe' @('build', '-trimpath', '-tags', 'production', '-ldflags', '-s -w -H windowsgui', '-o', (Join-Path $app 'CareerEvent.exe'), '.')
    }

    $sql = Join-Path $source 'sql'
    if (-not (Test-Path (Join-Path $sql 'schema.sql'))) { throw 'The SQL sources are missing.' }
    $postgres = Join-Path $root 'pgsql'
    if (-not (Test-Path (Join-Path $postgres 'bin\initdb.exe'))) {
        $pg = Get-Archive 'https://get.enterprisedb.com/postgresql/postgresql-17.9-1-windows-x64-binaries.zip' 'postgres-17.9' 'pgsql\bin\initdb.exe'
        $postgres = Join-Path $pg 'pgsql'
    }
    $settings = Join-Path $base 'windows.env'
    if (-not (Test-Path $settings)) {
        $previousSettings = @((Join-Path $root '.env'), (Join-Path $root 'build\windows-x64\.env')) |
            Where-Object { (Test-Path $_) -and ((Get-Content -LiteralPath $_) -match '^POSTGRES_PASSWORD=.{10,}$') } |
            Select-Object -First 1
        if (Test-Path (Join-Path $base 'database\PG_VERSION')) {
            if (-not $previousSettings) { throw 'Copy your previous Windows launcher .env next to this file to reuse the existing database.' }
            (Get-Content -LiteralPath $previousSettings) -match '^(POSTGRES_PASSWORD|CAREER_DB_PORT)=' |
                Set-Content -Encoding ascii -LiteralPath $settings
        } else {
            @('POSTGRES_PASSWORD=' + (New-Password); 'CAREER_DB_PORT=15433') |
                Set-Content -Encoding ascii -LiteralPath $settings
        }
    }
    $env:CAREER_DB_PORT = '15433'
    Get-Content -LiteralPath $settings | ForEach-Object {
        if ($_ -match '^(POSTGRES_PASSWORD|CAREER_DB_PORT)=(.+)$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
        }
    }
    $passwordCheck = "SELECT rolpassword IS NULL FROM pg_authid WHERE rolname='manager_user'"
    $bin = Join-Path $postgres 'bin'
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
        $startedDatabase = $true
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
            $scripts = @('types','schema','functions','read_models','data','demo_extension','roles','bootstrap_app')
            $existing = & "$bin\psql.exe" @connection -d career_event_db -X -At -c "SELECT to_regclass('public.city') IS NOT NULL"
            if ($LASTEXITCODE -ne 0) { throw 'Cannot check existing tables.' }
            if ($installed -eq 't') { $scripts = @() }
            elseif ($existing -eq 't') { throw 'Existing database is incomplete. Check postgres.log and repair the database before retrying.' }
            foreach ($script in $scripts) {
                Invoke-Checked "$bin\psql.exe" ($connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1','-f',(Join-Path $sql "$script.sql")))
            }
            New-Item -ItemType File -Force $complete | Out-Null
        }
        Invoke-Checked "$bin\psql.exe" ($connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1','-f',(Join-Path $sql 'upgrade_physical_model.sql')))
        $psqlArgs = $connection + @('-d','career_event_db','-X','-v','ON_ERROR_STOP=1')
        Invoke-Checked "$bin\psql.exe" ($psqlArgs + @('-f',(Join-Path $sql 'authentication.sql')))
        if ($env:CAREER_DEMO_DATA -eq '--demo-data') {
            Invoke-Checked "$bin\psql.exe" ($psqlArgs + @('-f',(Join-Path $sql 'demo_extension.sql')))
        }
        $needsPassword = & "$bin\psql.exe" @psqlArgs -Atc $passwordCheck
        if ($LASTEXITCODE -ne 0) { throw 'Cannot check the manager account.' }
        if ($needsPassword -eq 't') {
            Write-Host 'Set a password for manager_user.'
            Invoke-Checked "$bin\psql.exe" ($psqlArgs + @('-c',"SET password_encryption = 'scram-sha-256'",'-c','\password manager_user'))
        }
    } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }

    Remove-Item Env:POSTGRES_PASSWORD -ErrorAction SilentlyContinue
    $env:CAREER_DB_HOST = '127.0.0.1'
    $env:CAREER_DB_NAME = 'career_event_db'
    $env:CAREER_DB_SSL = 'disable'
    Write-Host 'Login: manager_user'
    Start-Process -FilePath (Join-Path $app 'CareerEvent.exe') -WorkingDirectory $app -Wait
} finally {
    try {
        if ($startedDatabase) {
            & "$bin\pg_ctl.exe" stop -D $data -m fast -w
            if ($LASTEXITCODE -ne 0) { Write-Warning "PostgreSQL stop failed. See $log." }
        }
    } finally { $lock.Dispose() }
}
