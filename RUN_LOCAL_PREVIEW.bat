@echo off
setlocal
cd /d "%~dp0"
echo QELVYRO local preview
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3 was not found. Install Python 3 and enable Add Python to PATH.
  pause
  exit /b 1
)
if not exist index.html (
  echo index.html was not found in this folder. Run this file from the extracted QELVYRO project root.
  pause
  exit /b 1
)
start "QELVYRO Preview" http://localhost:8000
python -m http.server 8000
endlocal
