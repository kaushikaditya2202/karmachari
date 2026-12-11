@echo off
setlocal
title Build KarmaChari APK

REM ------------------------------------------------------------------
REM  Builds the KarmaChari app in the Expo (EAS) cloud and saves the APK
REM  next to this file as KarmaChari.apk.
REM
REM    build-apk.bat             full run: install, check login, build, download
REM    build-apk.bat download    skip the build, just download the latest finished build
REM ------------------------------------------------------------------

set "ROOT=%~dp0"
set "APP=%ROOT%mobile"
set "OUT=%ROOT%KarmaChari.apk"
set "LATEST=%TEMP%\eas-latest-build.json"

cd /d "%APP%" 2>nul
if errorlevel 1 (
  echo [x] Cannot find the "mobile" folder next to this file.
  goto :fail
)

if /i "%~1"=="download" goto :download

echo.
echo === 1/4  Checking Node.js ===
where node >nul 2>nul
if errorlevel 1 (
  echo [x] Node.js is not installed. Get it from https://nodejs.org and run this again.
  goto :fail
)

echo.
echo === 2/4  Installing app dependencies ===
call npm install --no-audit --no-fund
if errorlevel 1 goto :fail

where eas >nul 2>nul
if errorlevel 1 (
  echo Installing the EAS build tool...
  call npm install -g eas-cli
  if errorlevel 1 goto :fail
)

echo.
echo === 3/4  Checking Expo login ===
call eas whoami >nul 2>nul
if errorlevel 1 (
  echo You are not logged in to Expo. Log in now:
  call eas login
  if errorlevel 1 goto :fail
)
call eas whoami

echo.
echo === Building in the cloud - this takes a few minutes, keep this window open ===
call eas build -p android --profile preview --wait
if errorlevel 1 (
  echo [x] The build did not finish. Scroll up for the reason.
  goto :fail
)

:download
echo.
echo === 4/4  Downloading the APK ===
call eas build:list --platform android --limit 1 --json --non-interactive > "%LATEST%"
if errorlevel 1 (
  echo [x] Could not read the build list from Expo.
  goto :fail
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$j = Get-Content -Raw '%LATEST%' | ConvertFrom-Json; $b = $j | Select-Object -First 1;" ^
  "if (-not $b) { Write-Host '[x] No builds found.'; exit 2 }" ^
  "if ($b.status -ne 'FINISHED') { Write-Host ('[x] Latest build status is ' + $b.status + ', not FINISHED.'); exit 3 }" ^
  "$u = $b.artifacts.buildUrl; if (-not $u) { Write-Host '[x] The build has no APK file.'; exit 4 }" ^
  "Write-Host 'Downloading...'; $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -Uri $u -OutFile '%OUT%'"
if errorlevel 1 goto :fail

echo.
echo ================================================================
echo  Done. APK saved to:
echo  %OUT%
echo.
echo  Copy it to your phone and open it. If Android asks, allow
echo  "Install unknown apps" for the app you opened it from.
echo ================================================================
echo.
pause
exit /b 0

:fail
echo.
echo Something went wrong - see the messages above.
echo.
pause
exit /b 1
