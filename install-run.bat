@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js 22.12+ is required. & exit /b 1)
where pnpm >nul 2>&1 || (echo pnpm 10+ is required. & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)" || (echo Node.js 22.12+ is required. & exit /b 1)
echo Installing Bankara dependencies (first setup requires internet)...
call pnpm install --no-frozen-lockfile || exit /b 1
call pnpm run build:backend || exit /b 1
call pnpm run typecheck:local || exit /b 1
call pnpm test || exit /b 1
call run.bat
exit /b %errorlevel%
