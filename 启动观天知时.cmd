@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "site=http://127.0.0.1:4191"
call :ready && goto open
powershell.exe -NoProfile -Command "Start-Process -FilePath (Get-Command node.exe -ErrorAction Stop).Source -ArgumentList 'preview.cjs','--port=4191' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"
if errorlevel 1 goto failed
for /l %%i in (1,1,10) do (
  timeout /t 1 /nobreak >nul
  call :ready && goto open
)
:failed
echo Cannot start the preview. Check Node.js and port 4191.
pause
exit /b 1

:ready
curl.exe --noproxy "*" -fs --max-time 2 "%site%/sky.html" | findstr.exe /L /C:"planet-viewer.css" >nul
exit /b %errorlevel%

:open
start "" "%site%/index.html"
