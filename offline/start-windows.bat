@echo off
setlocal
cd /d "%~dp0" || exit /b 1
py -3 -I -B launcher\serve.py
if errorlevel 1 pause
