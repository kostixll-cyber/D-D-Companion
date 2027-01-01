@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
title MyDungeon - Wi-Fi
if exist "runtime\node.exe" (
  "runtime\node.exe" server\host.mjs %1
  goto finish
)
if exist "..\.tools\node-v24.24.0-win-x64\node.exe" set "PATH=%~dp0..\.tools\node-v24.24.0-win-x64;%PATH%"
if not exist "node_modules\tsx\package.json" (
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
if not exist "dist\wifi-build.txt" (
  call npm.cmd run build:wifi
  if errorlevel 1 goto failed
)
node --import tsx server/wifi.mjs %1
:finish
if not errorlevel 1 exit /b 0
:failed
pause
exit /b 1
