@echo off
chcp 65001 >nul
title Chiếu bài Ma Thuật
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Chưa có Node.js. Hãy cài bản LTS tại https://nodejs.org rồi chạy lại.
  pause
  exit /b 1
)
if not exist node_modules\three (
  echo Đang cài đặt lần đầu, chờ một chút...
  call npm install || (pause & exit /b 1)
)
call npm run build --silent || (pause & exit /b 1)
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
node server/index.js
pause
