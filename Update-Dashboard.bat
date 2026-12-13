@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   EPS Fuel Price Projection - Weekly Dashboard Updater
echo ============================================================
echo.

if "%~1"=="" (
  echo No Excel file dropped. Checking data\latest.xlsm or default desktop file...
  node scripts/extractData.mjs
) else (
  echo Extracting data from: "%~1"
  node scripts/extractData.mjs "%~1"
)

if %errorlevel% neq 0 (
  echo.
  echo [ERROR] Extraction failed. Check the workbook path and sheet names.
  pause
  exit /b 1
)

echo.
echo Building production dashboard...
call npm run build

if %errorlevel% neq 0 (
  echo.
  echo [ERROR] Build failed.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo   SUCCESS! Updated files ready for GitHub:
echo     - public\data\latest.json  (upload to GitHub public/data/)
echo     - src\data\defaultDataset.json
echo     - dist\  (ready for GitHub Pages)
echo ============================================================
echo.
pause
