@echo off
set /p A=Turn the usage meters ON or OFF? (on/off): 
if /i "%A%"=="off" (powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\Prism.ps1" -Action Meters -Off) else (powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\Prism.ps1" -Action Meters)
pause
