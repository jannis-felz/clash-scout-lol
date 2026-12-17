@echo off
setlocal EnableDelayedExpansion

set "SRC=%~dp0"
if "%SRC:~-1%"=="\" set "SRC=%SRC:~0,-1%"

echo ====================================================
echo   Building ClashScout Windows Installer (ClashScout-Setup.exe)
echo ====================================================
echo [INFO] Source: %SRC%

set "WORKDIR=%SRC%"
set "IS_UNC=0"
if "%SRC:~0,2%"=="\\" set "IS_UNC=1"

if "%IS_UNC%"=="1" (
  set "WORKDIR=%TEMP%\clashscout-build"
  echo [INFO] UNC path detected. Syncing changes to !WORKDIR!...
  if not exist "!WORKDIR!" mkdir "!WORKDIR!"
  robocopy "%SRC%\backend" "!WORKDIR!\backend" /MIR /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS >nul
  robocopy "%SRC%\frontend" "!WORKDIR!\frontend" /MIR /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS >nul
  robocopy "%SRC%\desktop" "!WORKDIR!\desktop" /MIR /XD node_modules dist app-backend app-public /NFL /NDL /NJH /NJS /NC /NS >nul
)

if exist "!WORKDIR!\release\ClashScout-Setup.exe" del /F /Q "!WORKDIR!\release\ClashScout-Setup.exe"

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  echo [INFO] Node.js found locally. Building natively on Windows...
  pushd "!WORKDIR!\desktop"
  call npm install
  if !ERRORLEVEL! neq 0 goto :error
  call npm run dist:win
  if !ERRORLEVEL! neq 0 goto :error
  popd
  goto :copy_out
)

set "CACHE_DIR=%TEMP%\clashscout-cache"
if not exist "!CACHE_DIR!\npm" mkdir "!CACHE_DIR!\npm"
if not exist "!CACHE_DIR!\electron" mkdir "!CACHE_DIR!\electron"
if not exist "!CACHE_DIR!\electron-builder" mkdir "!CACHE_DIR!\electron-builder"

echo [INFO] Using cached Docker builder image (only for build, not needed at runtime)...
docker run --rm -v "!WORKDIR!:/project" -v "!CACHE_DIR!\npm:/root/.npm" -v "!CACHE_DIR!\electron:/root/.cache/electron" -v "!CACHE_DIR!\electron-builder:/root/.cache/electron-builder" -w /project/desktop electronuserland/builder:wine /bin/bash -c "npm install && npm run dist:win"
if %ERRORLEVEL% neq 0 goto :error

:copy_out
if not exist "!WORKDIR!\release\ClashScout-Setup.exe" (
  echo [ERROR] Expected output not found at !WORKDIR!\release\ClashScout-Setup.exe
  goto :error
)
if "%IS_UNC%"=="1" (
  echo [INFO] Stopping running ClashScout.exe if active...
  taskkill /IM ClashScout.exe /F >nul 2>nul
  if not exist "%SRC%\release" mkdir "%SRC%\release"
  copy /Y "!WORKDIR!\release\ClashScout-Setup.exe" "%SRC%\release\ClashScout-Setup.exe"
  if !ERRORLEVEL! neq 0 goto :error
)

echo.
echo ====================================================
echo   SUCCESS! Windows installer created:
dir "%SRC%\release\ClashScout-Setup.exe" | findstr /I "ClashScout-Setup.exe"
echo ====================================================
pause
exit /b 0

:error
echo.
echo [ERROR] Build failed! Check the output above.
pause
exit /b 1
