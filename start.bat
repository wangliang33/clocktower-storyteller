@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "CLOCK_NODE=node"
if exist ".local\node\node.exe" set "CLOCK_NODE=%CD%\.local\node\node.exe"
"%CLOCK_NODE%" -e "process.exit(Number(process.versions.node.split('.')[0])<20?1:0)" 2>nul
if errorlevel 1 (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%CD%\install-node.ps1"
  if errorlevel 1 (
    echo 自动安装失败，请到 https://nodejs.org/ 手工安装 Node.js。
    pause
    exit /b 1
  )
  set "CLOCK_NODE=%CD%\.local\node\node.exe"
)
"%CLOCK_NODE%" server.mjs --open
pause
