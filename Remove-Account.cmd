@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\Prism.ps1" -Action Remove
pause
