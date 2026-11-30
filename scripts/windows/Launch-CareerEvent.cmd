@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-CareerEvent.ps1"
set "career_exit=%ERRORLEVEL%"
pause
exit /b %career_exit%
