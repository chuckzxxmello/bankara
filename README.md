# BANKARA
## Personal Financial Auditing, Management and Capital Allocation System

A locally operated, single-user financial information system. The operating cycle is Record → Classify → Reconcile → Analyze → Allocate → Monitor → Audit → Report.

### Active development: financial foundation (stage 1)
React/TypeScript/Vite with IBM Carbon, TanStack Query and Table; separate Node.js/TypeScript/Fastify API using Zod, SQLite and Drizzle. Recharts and ExcelJS are available for later reporting and spreadsheet phases. Existing React wallet pages, C++ Drogon source, PostgreSQL schema and Docker stack are preserved, not deleted. The default mode restores the original React home, login, registration, TOTP, dashboard, transactions and settings screens, now backed by Fastify/SQLite. The financial workstation is accessible under Financial Records for the first registered owner. Demo wallet transactions are isolated from personal financial data.

### Windows setup
- Node.js 22.12+ (22 or 24 LTS recommended) and pnpm 10+.
- First setup: run `install-run.bat` (installs dependencies, checks backend types and runs tests, then starts dev servers). Native better-sqlite3 may require Windows C++ build tools if a compatible prebuilt binary is unavailable.
- Development: `run.bat`, open http://127.0.0.1:3000.
- Local built UI: `build-prod.bat`, open http://127.0.0.1:5151.
- Stop the process with Ctrl+C. No Docker or PostgreSQL needed for the default mode.
- The existing pnpm lockfile predates these dependency changes. The first successful install updates it; review and commit the resulting lockfile before using frozen installs.
- `pnpm test`, `pnpm run build:backend`, `pnpm lint`, `pnpm format` cover the new code.

### Local financial records
Create an account with a known opening balance, then record completed income, expense or same-currency internal transfer movements. All amounts are stored as integer minor units; computed totals use bigint and API aggregate amounts are decimal strings. PHP, USD, EUR and JPY are the initial supported currencies; no silent conversion or combined currency totals. Amounts are capped per record at 10^12 minor units. Recorded balances may be negative and are not externally verified. Internal transfers change account balances without changing total income/expenses. No real funds are moved.

SQLite file: `nodejs/data/bankara.sqlite`. Schema migrations 001 and 002 are applied at first startup and tracked by SQLite user_version. Accounts/journal creation and their structured audit events are atomic. Existing PostgreSQL data is not imported; it remains untouched. Corrections, editing, cancellation, reconciliation and audit review UI are not implemented yet. Do not enter production financial data until build, tests, backup restore and local security review pass.

Run `backup.bat` to create a uniquely named SQLite online backup under `nodejs/backups/`. Keep copies somewhere private; neither the database nor backup files are encrypted by this application. Restore is a manual, untested operation: stop all processes and preserve the current database plus any sidecars before replacing it with a verified backup. Do not copy just a live WAL-mode database file. Data and backup folders are ignored by Git.

### Security and scope
The new API binds to 127.0.0.1:5151. Host/origin and custom-header checks protect the intended browser flow; no CORS is enabled. Local mode requires an authenticated session for financial and demo data. Passwords use scrypt, session tokens are random and stored as hashes, and TOTP is supported. The first registered user becomes the sole financial owner; subsequent accounts are demo-only. The owner cannot be deleted from the UI. Local mode is not designed for public deployment; the database and TOTP secrets are not encrypted at rest. Verification and password recovery links appear in the private server console, not in email; these do not independently verify email ownership. Do not expose the console or copy these links into logs or chats. Existing PostgreSQL users, passwords, MFA secrets and transactions are not imported.

### Legacy stack
Run `run-legacy.bat` with Docker Desktop, valid local .env, and a reviewed configuration to opt in to the original backend. `pnpm run legacy:stop:backend` stops the containers. Port 5150 remains assigned to Drogon; the same frontend codebase can use the old routes via Vite's legacy mode. Original README: [legacy wallet](docs/legacy-wallet.md). The PostgreSQL configuration, schema and volume are retained; nothing is migrated or wiped.

### Roadmap
1. Foundation: accounts, journal, currency handling, exact balances, income/expense classification and creation audit records.
2. Accounting: correction/reversal records, obligations, asset and liability registers.
3. Auditing: statements, verification, reconciliation, exceptions, audit review.
4. Capital allocation: versioned policies, explainable surplus, proposals versus recorded execution, adherence.
5. Reporting: cash flow by period, savings and net worth.
6. Portfolio register and valuation tracking (no trading).
7. Validated spreadsheet imports and exports. Optional Google Sheets integration.

The journal is a simple movement register, not a formal double-entry general ledger. Double-entry can improve balancing and reporting but adds a chart of accounts and posting rules; evaluate that before stage 2. Later stages are not claimed to be implemented. See [financial foundation notes](docs/financial-foundation.md).
