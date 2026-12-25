@echo off
setlocal
pushd "%~dp0" || exit /b 1
chcp 65001 >nul
node international\tools\sync-global.mjs
set "rc=%errorlevel%"
popd
pause
exit /b %rc%
