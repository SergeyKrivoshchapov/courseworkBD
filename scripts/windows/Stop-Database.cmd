@echo off
setlocal
cd /d "%~dp0"
if exist "pgsql\bin\pg_ctl.exe" (
  "pgsql\bin\pg_ctl.exe" stop -D "%LOCALAPPDATA%\CareerEventDemo\database" -m fast
) else (
  docker compose stop
)
if errorlevel 1 pause
