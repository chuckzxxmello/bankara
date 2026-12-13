@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js 22.12+ is required. & exit /b 1)
where pnpm >nul 2>&1 || (echo pnpm 10+ is required. & exit /b 1)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)" || (echo Node.js 22.12+ is required. & exit /b 1)
echo Bankara local development: http://127.0.0.1:3000
call pnpm run dev:all
exit /b %errorlevel%
