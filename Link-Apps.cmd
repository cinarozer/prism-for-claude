@echo off
set /p A=Turn the link between your apps ON or OFF? (on/off): 
if /i "%A%"=="off" (powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\Prism.ps1" -Action Link -Off) else (powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\Prism.ps1" -Action Link)
pause
