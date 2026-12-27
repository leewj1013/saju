@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title SaJu - localhost:3200
node apps\api\scripts\start-local.mjs %1
if errorlevel 1 (
  echo Check the error above. Node.js 24 is required.
  pause
  exit /b 1
)
