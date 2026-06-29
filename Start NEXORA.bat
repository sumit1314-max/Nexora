@echo off
REM Double-click launcher for NEXORA (starts backend + desktop app).
REM Bypasses the PowerShell execution-policy prompt for this one script.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-nexora.ps1"
pause
