@echo off
setlocal EnableDelayedExpansion

set "SRC=%~dp0"
if "%SRC:~-1%"=="\" set "SRC=%SRC:~0,-1%"

echo ====================================================
echo   Building Standalone ClashScout.exe (Desktop App)
echo ====================================================
echo [INFO] Source: %SRC%

set "WORKDIR=%SRC%"
set "IS_UNC=0"
if "%SRC:~0,2%"=="\\" set "IS_UNC=1"

if "%IS_UNC%"=="1" (
  set "WORKDIR=%TEMP%\clashscout-build"
  echo [INFO] UNC path detected. Staging build files into !WORKDIR! ...
  if exist "!WORKDIR!" rmdir /s /q "!WORKDIR!"
  mkdir "!WORKDIR!"
  robocopy "%SRC%\backend" "!WORKDIR!\backend" /E /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS >nul
  robocopy "%SRC%\frontend" "!WORKDIR!\frontend" /E /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS >nul
  robocopy "%SRC%\desktop" "!WORKDIR!\desktop" /E /XD node_modules dist app-backend app-public /NFL /NDL /NJH /NJS /NC /NS >nul
)

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  echo [INFO] Node.js found locally. Building natively on Windows...
  pushd "!WORKDIR!\desktop"
  call npm install
  if %ERRORLEVEL% neq 0 goto :error
  call npm run dist:win
  if %ERRORLEVEL% neq 0 goto :error
  popd
  goto :copy_out
)

echo [INFO] Node.js not found on Windows PATH. Using Docker builder image (only for build, not needed at runtime)...
docker run --rm -v "!WORKDIR!:/project" -w /project/desktop electronuserland/builder:wine /bin/bash -c "npm install && npm run dist:win"
if %ERRORLEVEL% neq 0 goto :error

:copy_out
if "%IS_UNC%"=="1" (
  if not exist "%SRC%\release" mkdir "%SRC%\release"
  copy /Y "!WORKDIR!\release\ClashScout.exe" "%SRC%\release\ClashScout.exe" >nul
  if %ERRORLEVEL% neq 0 goto :error
)

echo.
echo ====================================================
echo   SUCCESS! Standalone desktop app created at:
echo   %SRC%\release\ClashScout.exe
echo ====================================================
pause
exit /b 0

:error
echo.
echo [ERROR] Build failed! Check the output above.
pause
exit /b 1
