# BANKARA — Development edit log

This file records the migration and all assistant-authored commits on the Bankara financial foundation branch, including the initial local migration supplied by the user. Entries are grouped by the actual GitLab commit date (Philippine time, UTC+08:00), then listed in chronological order. Each entry identifies the affected files and substantive changes; it does not claim unexecuted tests passed.

## Sunday, December 13, 2026

### 16:33:06 — GitLab migration (`59237d7`)

User's local Bankara repository was migrated from its prior GitHub source into GitLab `zeta515505/void`. The assistant inspected the directory listing and staged diff, then guided the user through Git Bash; the migration itself was performed by the user.

- Modified `.gitignore`: rebuilt malformed/binary ignore file as plain ASCII; separated dependency, generated build, IDE, environment, OS and sandbox rules; excluded nested Hello World Code::Blocks project, machine-specific Drogon IDE configuration and local workspace artifacts; retained the example environment template.
- Added `drogon/.clang-format`: LLVM-derived style, tabs and four-space width, constructor initializer formatting, access modifier settings.
- Modified `drogon/src/JwtFilter.cpp`: shortened missing JWT secret exception text.
- Modified `drogon/src/TransactionController.cpp`: reformatted getBalance signature and removed trailing whitespace in transfer/demo functions; no apparent business logic change in that diff.
- Kept original GitHub remote separate during migration, repaired ignore exclusions and avoided staging .env, node_modules, dist and generated builds. GitLab protected main initially rejected force push; successful migration commit was subsequently verified.
- Original React, Drogon C++ and PostgreSQL project files became the baseline for the new branch. Tracked historical Drogon IDE/static assets were not removed.

### 17:01:23 — Add local Fastify SQLite financial foundation and isolate legacy stack (`2939f39`)

Created branch `bankara/local-financial-foundation` from migration commit `59237d7`, keeping main unchanged. This commit changed 18 paths.

#### Root configuration and dependencies
- Modified `package.json`: changed name from bankara-wallet to bankara, version to 0.2.0; specified Node >=22.12 and pnpm >=10; retained React, Carbon, icons, React Router and QR-code dependencies; added TanStack Query, TanStack Table and Recharts; added TypeScript, ESLint, typescript-eslint and Prettier; changed concurrently range to ^9.2.1. Added explicit Vite dev/build/preview config, concurrently-based dev:all, Node backend start/typecheck, test, backup, lint/format and opt-in legacy scripts. Removed the default dependence on Docker startup.
- Added `pnpm-workspace.yaml`: included nodejs package and allowed better-sqlite3/esbuild build scripts.
- Modified `vite.config.ts`: explicit React plugin; localhost dev 3000 and preview 4173, strict ports; /api proxy to Fastify 5151 by default or Drogon 5150 in legacy mode; changeOrigin enabled.
- Modified `vite.config.js`: compatibility re-export of the authoritative TypeScript configuration.
- Modified `docker-compose.yml`: applied opt-in legacy profile to backend and PostgreSQL services; preserved ports, volumes, environment, health check and schema mount.
- Modified `.gitignore`: excluded nodejs/data, nodejs/backups, SQLite database and sidecar patterns and DB WAL/SHM files.
- Added `eslint.config.mjs`: TypeScript ESLint recommended rules, generated/dependency ignores.
- Added `nodejs/package.json`: ESM workspace package; Fastify, @fastify/static, better-sqlite3, Drizzle ORM, Zod and ExcelJS; Node/SQLite types, tsx, TypeScript and Vitest; dev, start, typecheck, test and backup commands.
- Added `nodejs/tsconfig.json`: ES2022/NodeNext, strict, noEmit, Node types, source/test scope.

#### Database and ledger
- Added `nodejs/migrations/001_foundation.sql`: accounts, journal and audit_events; unique account/currency pair; journal source/destination composite foreign keys; allowed account/entry kinds and currency checks; integer amount bounds; direction and distinct-account constraints; date/source/destination indexes.
- Added `nodejs/src/schema.ts`: Drizzle definitions for accounts, journal and auditEvents, mapping SQL snake_case columns to TypeScript properties.
- Added `nodejs/src/db.ts`: local database path, directory creation, SQLite foreign keys, 5000 ms busy timeout, WAL, migration 001, user_version tracking, Drizzle initialization, connection cleanup on error.
- Added `nodejs/src/validation.ts`: strict Zod account and journal schemas; PHP/USD/EUR/JPY; seven account types; amount limits; UUID account references; date, text length and direction validation; optional institution/reference defaults.
- Added `nodejs/src/ledger.ts`: UUID and timestamp creation, atomic account/journal and audit inserts, account existence/currency checks, calculated account balances and per-currency summaries with BigInt, journal sorting by occurrence/creation/ID. Transfers alter balances but not income or expense totals.
- Added `nodejs/src/server.ts`: Fastify body limit, localhost host allowlist, origin and x-bankara-local guard, security/no-store response headers, error mapping, health/accounts/journal/summary APIs, optional built UI static serving, SQLite close hook. Initial financial endpoints were local-only without login; later identity commit added authentication and owner checks.
- Added `nodejs/src/index.ts`: startup at 127.0.0.1:5151, startup error reporting, shutdown hooks.
- Added `nodejs/src/backup.ts`: refuse missing database; private backup directory, timestamp/UUID naming, SQLite online backup and connection cleanup.
- Added `nodejs/test/ledger.test.ts`: in-memory API tests for account creation, transfer neutrality, mixed currency rejection, fractional minor-unit rejection, income/expense calculations, exact expected balances, audit count and request guard.

### 17:02:17 — Connect Carbon financial workstation and add Windows scripts (`9c9a274`)

13 paths changed. This was the initial workstation implementation; the later restoration commit corrected the mistaken default frontend replacement.

- Modified `src/App.tsx`: initially selected LocalApp in normal mode and preserved AppRouter in legacy mode.
- Added `src/vite-env.d.ts`: Vite client type reference.
- Added `src/local/api.ts`: typed account, journal, currency and summary responses; relative JSON API requests with local guard; error handling; exact decimal-string parsing using BigInt; two decimal places except JPY; bounded record amounts; currency-labelled exact formatting.
- Added `src/local/LocalApp.tsx`: QueryClient provider and queries/mutations; Overview, Accounts and Journal tabs; Carbon components; create account form (name, institution, type, currency, opening balance); journal form (income, expense, internal transfer, currency-filtered accounts, date, amount, category, description, reference); TanStack Table journal rendering; account lookup, invalidation, loading/error/retry and empty states; currency-separated summary and recorded/unverified labels.
- Added `src/local/local.css`: local shell, header, nav, responsive content, Carbon tile styling, form width, horizontally scrollable tables and typography.
- Modified `run.bat`: changed to default Node/Vite development launcher; set working directory to script location; check Node/pnpm and minimum Node version; propagate exit status.
- Modified `install-run.bat`: removed default Docker/.env setup; install pnpm dependencies with non-frozen lockfile, typecheck backend, run tests and start dev only if successful.
- Modified `build-prod.bat`: replaced default Drogon startup with backend typecheck, Vite build and local Node server.
- Added `run-legacy.bat`: optional Docker startup using legacy scripts and .env template if missing; launch Vite legacy mode.
- Added `backup.bat`: Windows entry point for SQLite backup with environment checks.
- Added `docs/legacy-wallet.md`: copied original README to preserve original project description, security topics and setup instructions.
- Added `docs/financial-foundation.md`: financial rules, journal model tradeoffs, exact arithmetic, scope exclusions and acceptance checks.
- Modified `README.md`: introduced financial system purpose, active stack, setup, data integrity, private database/backup paths, scope, limitations and seven-stage roadmap.

### 17:02:40 — Harden startup and validate new frontend types (`ded5d56`)

9 paths changed.

- Modified root `package.json`: added typecheck:local script.
- Added `tsconfig.local.json`: extend existing strict frontend config and scope to src/local plus Vite types.
- Modified `install-run.bat` and `build-prod.bat`: added fail-fast local frontend type checks.
- Modified `nodejs/package.json`: pass --serve-ui only for start (built UI).
- Modified `nodejs/src/index.ts`: read --serve-ui from process arguments; simplified catch; dev no longer serves stale dist by default.
- Modified `nodejs/src/server.ts`: safely narrow error statusCode before mapping client errors.
- Modified `nodejs/src/db.ts`: moved schema-version reading and migration decision inside immediate transaction to avoid startup races; reject newer schema versions.
- Modified `src/local/LocalApp.tsx`: preserve string validation errors in notifications instead of showing generic unknown error.

### 17:36:55 — Port Drogon identity, TOTP and isolated wallet APIs to Fastify SQLite (`8f9a253`)

6 paths changed. This migration brought the existing backend API contracts into the new Node.js backend rather than discarding the original application.

#### Database
- Added `nodejs/migrations/002_identity_wallet.sql`: local_users with unique email, one-owner partial unique index, password hash, verification flag, MFA secret/enabled/replay step, failed attempt and lockout state, disabled state; local_tokens with digest, owner FK, purpose, expiry and pending password hash plus index; demo_wallet_entries with sender/receiver FKs, exact bounded minor units, no self-transfer and sender/receiver indexes.
- Modified `nodejs/src/db.ts`: support schema version 2, apply migration 002 to existing version-1 databases and new databases in the same migration transaction, retain prior financial records, reject newer versions.

#### Authentication and security
- Added `nodejs/src/identity-crypto.ts`: random 32-byte tokens, SHA-256 token digests, random password salts, scrypt hashing (N=32768, r=8, p=1), constant-time password comparison, base32 TOTP secret generation/decoding, HMAC-SHA1 six-digit TOTP with 30-second steps and replay-aware matching across adjacent steps.
- Added `nodejs/src/identity.ts`: 12 authentication and 4 MFA routes matching original frontend endpoint paths; validate email/password/code/token input; normalize email; first registration becomes sole financial owner; later users are demo-only.
- Registration: strong password rule, duplicate check and transactional first-owner assignment; create expiring verification token and print local link.
- Login: generic invalid credentials, dummy hash for unknown user, persistent failed attempts, progressive 1/5/10-minute locks at 3/5/7 failures, revoke sessions/challenges on lockout; return a five-minute MFA challenge when enabled.
- MFA login: validate challenge and code, reject replay, consume challenge and issue session.
- Sessions: opaque random token with hashed database storage, 24-hour expiry, HttpOnly/SameSite=Strict cookie, profile lookup and explicit logout revocation.
- Verification: one-hour verification link, consume token on verification, authenticated resend; no external email transport.
- Password recovery/change: expiring 15-minute reset/change links in private console; reset and confirmation update password hash and revoke existing tokens; require current password for requesting a change.
- Account deactivation: require password; block deleting the financial owner; disable demo user and invalidate tokens while keeping transaction history.
- MFA setup/status/verify/disable: return Base32 secret and otpauth URI, enable after code verification, enforce replay checks, require password for disabling, revoke/rotate sessions on changes.
- Added process-local identity mutation rate limit (40 requests per minute); account-level lock state stored persistently. Exposed requireUser with optional owner restriction.
- Architectural difference: JWT replaced with revocable database-backed sessions. This is a port of functionality, not a byte-for-byte C++ translation.

#### Wallet and API integration
- Added `nodejs/src/demo-wallet.ts`: old /api/balance, /api/transactions, /api/transfer and /api/demo-funds contracts; calculate isolated balances with BigInt; decimal string amounts; exact string-to-minor-unit conversion; reject invalid/zero amount, unknown/disabled recipient, self-transfer and insufficient demo funds; execute transfer under SQLite immediate transaction; demo mint adds USD 100 only to demo wallet; map history rows to sent/received and counterparty fields.
- Modified `nodejs/src/server.ts`: register identity and wallet services, map IdentityError status, require authenticated financial owner on all accounts/journal/summary endpoints, add static built-UI paths for original login/dashboard/transactions/settings/recovery and new financial route.
- Kept C++ Drogon implementation and PostgreSQL files intact. No old PostgreSQL user, credential, MFA or financial data was imported.

### 17:37:59 — Restore original React routes, authentication screens, dashboard and settings (`a3fff12`)

15 paths changed. This corrects the earlier replacement of the original primary interface.

- Modified `src/App.tsx`: removed direct LocalApp default rendering; restore AppRouter in all modes.
- Added `src/apiFetch.ts`: restrict requests to relative /api paths, retain headers, set x-bankara-local in default mode and same-origin credentials; omit custom local guard in legacy mode.
- Modified `src/context/AuthContext.tsx`: use apiFetch for profile and logout; add is_owner field to state and login contract, update on profile/login, clear on logout/failure; memoize verifyEmail callback.
- Modified `src/pages/Welcome.tsx`: existing login, registration, MFA challenge and forgot password screens now call Node-compatible helper; carry owner flag in completed login.
- Modified `src/pages/VerifyEmail.tsx`: same-origin API helper; prevent duplicate effect submissions of one-time verification token with useRef.
- Modified `src/pages/ResetPassword.tsx`: preserve original password reset form, connect via apiFetch.
- Modified `src/pages/ConfirmPasswordChange.tsx`: same-origin helper, prevent duplicate token submission, refresh profile after successful confirmation in local mode.
- Modified `src/pages/Settings.tsx`: original profile, password change, QR enrollment, MFA verification/disable, resend verification and deletion controls use apiFetch; read owner flag; disable owner deletion button and revise warnings to explain demo deactivation and retained history.
- Modified `src/pages/Dashboard.tsx`: restore existing UI and its API calls; clarify simulated wallet and USD balance; relabel Quick Send and transfer success wording as simulation; retain demo funds and transaction navigation.
- Modified `src/pages/Transactions.tsx`: connect existing table to Node API, label as demo wallet history, display exact returned decimal amount instead of parseFloat rounding.
- Modified `src/pages/Home.tsx`: preserve original layout and login button; describe active Node/SQLite mode or legacy Drogon mode.
- Modified `src/routes/AppRouter.tsx`: retain existing public and protected routes; add protected /financial route, available only to owner in non-legacy mode.
- Modified `src/components/layout/DashboardLayout.tsx`: retain original sidebar/header/logout; add Financial Records link for local owner only.
- Modified `src/local/api.ts`: use shared apiFetch for financial requests.
- Modified `src/local/LocalApp.tsx`: adapt workstation header to Financial Records inside restored layout.
- Original React styling, logos, QR component and public pages remain in the repository. The new financial records interface is additive rather than a replacement.

### 17:38:46 — Add authentication regression tests and document restored flows (`d38c4c9`)

3 paths changed.

- Modified `nodejs/test/ledger.test.ts`: register/login an owner in test setup, attach session cookie and exercise authenticated financial APIs while retaining original balance, validation and audit assertions.
- Added `nodejs/test/identity.test.ts`: in-memory integration scenario covering unauthenticated rejection, registration, owner profile, TOTP setup/verification, session rotation, logout, MFA challenge without authenticated access, successful MFA login, wrong endpoint and reused challenge rejection, demo mint, no effect on personal summary, second-user registration, exact demo transfer balances and non-owner financial access rejection. Added RFC 6238 SHA-1 vector assertion reduced to six digits.
- Modified `README.md`: document original UI as default again, owner-only Financial Records, separate demo wallet, migration 002, password/session/TOTP security, owner restriction, local console verification/recovery, unencrypted database and no PostgreSQL data import.

### Documentation update — README and edit log

- Updated `README.md` with project purpose, mode comparison, complete technology stack, system architecture, legacy architecture, authentication flow, financial recording flow, source directory tree, Node API endpoint catalog (26 method/path combinations), database ER diagram and migration notes, financial rules, Windows/Git Bash setup, batch scripts, security, backups, roadmap and verification limitations.
- Added `edit.md` as the dated development log; cross-referenced all six assistant-authored implementation commits and the migration baseline with affected paths, substantive additions, modifications and architectural decisions.
- No application source, dependencies, schema or existing financial data changed in this documentation commit.

## Pending verification and known limitations

- Runtime dependencies and refreshed pnpm-lock.yaml, type checking, Vite build and Vitest execution must be validated on Windows. Tests are written, not reported as passing.
- Backend security review, browser end-to-end tests and backup restore remain unverified.
- Original PostgreSQL records and credentials are not imported into SQLite.
- Local verification/recovery uses console links, not actual email; it does not establish mailbox ownership.
- SQLite and TOTP secrets are not encrypted at rest. Not intended for public deployment.
- Financial owner is intentionally non-deletable; demo accounts are deactivated rather than deleting their ledger history.
- Full reconciliation, corrections, obligations, assets/liabilities, versioned allocation, reporting, portfolio and spreadsheet workflows are still planned; Recharts and ExcelJS are dependencies only.
- Draft merge request !1 holds changes on bankara/local-financial-foundation. Main is not modified by the implementation or documentation commits.
- Future entries should use the actual commit date, include commit ID, all affected files, relevant API/schema/UI changes, testing outcome, decisions and remaining issues. Do not mark planned work as complete.
