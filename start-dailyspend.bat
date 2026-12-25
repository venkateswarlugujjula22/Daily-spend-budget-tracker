@echo off
start "Daily Spend Backend" cmd /k "cd /d "%~dp0backend" && npm run dev"
start "Daily Spend Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"
timeout /t 3 /nobreak >nul
start http://localhost:5173
