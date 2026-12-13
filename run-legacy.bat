@echo off
setlocal
cd /d "%~dp0"
rem Optional original Drogon/PostgreSQL stack. Docker Desktop required.
if not exist .env copy .env.example .env
call pnpm run legacy:build:backend || exit /b 1
call pnpm run legacy:start:backend || exit /b 1
call pnpm run legacy:dev
exit /b %errorlevel%
