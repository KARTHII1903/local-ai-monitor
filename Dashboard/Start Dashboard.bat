@echo off
setlocal
cd /d "%~dp0"
title Local AI Monitor
if exist "..\.venv\Scripts\python.exe" (
  "..\.venv\Scripts\python.exe" launcher.py
  goto done
)
if exist "%USERPROFILE%\Projects\local-ai-monitor\.venv\Scripts\python.exe" (
  "%USERPROFILE%\Projects\local-ai-monitor\.venv\Scripts\python.exe" launcher.py
  goto done
)
py -3 -c "import sys" >nul 2>&1
if not errorlevel 1 (
  py -3 launcher.py
) else (
  python launcher.py
)
:done
if errorlevel 1 (
  echo Check Python 3 is available and the ZIP was fully extracted.
  pause
)
