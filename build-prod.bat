@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js 22.12+ is required. & exit /b 1)
where pnpm >nul 2>&1 || (echo pnpm 10+ is required. & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)" || (echo Node.js 22.12+ is required. & exit /b 1)
call pnpm run build:backend || exit /b 1
call pnpm run typecheck:local || exit /b 1
call pnpm run build || exit /b 1
echo Bankara local production UI: http://127.0.0.1:5151
call pnpm run start:backend
exit /b %errorlevel%
