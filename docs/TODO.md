# BANKARA
## Financial Auditing and Capital Allocation System

A locally operated, single-user financial information system.
The operating cycle is:

Record → Classify → Reconcile → Analyze → Allocate → Monitor → Audit → Report.

## 1. Technology stack

| Layer                         | Technology                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| User interface                | React 18, TypeScript, IBM Carbon React/Styles/Icons                                        |
| Routing                       | React Router                                                                               |
| Build and development         | Vite, pnpm workspace, concurrently                                                         |
| API state and tables          | TanStack Query, TanStack Table (financial records)                                         |
| MFA presentation              | qrcode.react                                                                               |
| Backend                       | Node.js, TypeScript, Fastify                                                               |
| Validation                    | Zod                                                                                        |
| Database                      | SQLite, better-sqlite3                                                                     |
| Data access                   | Drizzle ORM (financial ledger); parameterized SQLite statements (identity and demo wallet) |
| Identity                      | Node crypto scrypt, hashed opaque session tokens, TOTP/HMAC-SHA1                           |
| Testing                       | Vitest                                                                                     |
| Quality tools                 | TypeScript strict mode, ESLint, Prettier                                                   |
| Future reporting/spreadsheets | Recharts, ExcelJS (dependencies added, not integrated yet)                                 |
| Preserved legacy stack        | Drogon, C++, CMake, PostgreSQL, Docker Compose                                             |

## 2. Directory structure

The following tree shows source and configuration files. Generated or historical build assets within the preserved Drogon tree are condensed; runtime paths marked as generated are not tracked.

```text
bankara/
├── app/                          # Preserved earlier frontend files
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/ui/button.tsx      # Preserved earlier UI component
├── lib/utils.ts
├── public/                       # Original logos, favicons and web manifest
├── src/
│   ├── App.tsx                   # Original AppRouter is the entry point
│   ├── App.css
│   ├── main.tsx
│   ├── apiFetch.ts               # Same-origin API request helper
│   ├── vite-env.d.ts
│   ├── components/
│   │   ├── layout/
│   │   │   ├── DashboardLayout.tsx / .css
│   │   │   ├── Header.tsx / .css
│   │   │   ├── Footer.tsx / .css
│   │   │   └── Layout.tsx / .css
│   │   └── ui/
│   │       ├── Features.tsx / .css
│   │       └── Hero.tsx / .css
│   ├── context/AuthContext.tsx
│   ├── routes/AppRouter.tsx
│   ├── theme/carbonTheme.ts
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Welcome.tsx / .css    # Login, registration, MFA, forgot password
│   │   ├── VerifyEmail.tsx
│   │   ├── ResetPassword.tsx
│   │   ├── ConfirmPasswordChange.tsx
│   │   ├── Dashboard.tsx / .css
│   │   ├── Transactions.tsx
│   │   ├── Settings.tsx
│   │   ├── About.tsx
│   │   ├── Contact.tsx / .css
│   │   ├── Services.tsx / .css
│   │   └── Page.css
│   └── local/
│       ├── LocalApp.tsx          # Owner-only financial workstation
│       ├── api.ts                # Typed requests and exact amount formatting
│       └── local.css
├── nodejs/
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts              # Startup and shutdown
│   │   ├── server.ts             # Fastify routes and guards
│   │   ├── db.ts                 # SQLite initialization and migrations
│   │   ├── schema.ts             # Drizzle financial table definitions
│   │   ├── validation.ts         # Zod financial input schemas
│   │   ├── ledger.ts             # Financial business logic
│   │   ├── identity.ts           # Auth, sessions, recovery and MFA APIs
│   │   ├── identity-crypto.ts    # Password hashing and TOTP
│   │   ├── demo-wallet.ts        # Isolated legacy wallet API port
│   │   └── backup.ts
│   ├── migrations/
│   │   ├── 001_foundation.sql
│   │   └── 002_identity_wallet.sql
│   ├── test/
│   │   ├── ledger.test.ts
│   │   └── identity.test.ts
│   ├── data/bankara.sqlite       # Generated, private, ignored
│   └── backups/                  # Generated, private, ignored
├── drogon/                       # Preserved legacy C++ implementation
│   ├── include/                  # Controllers, filters and TOTP headers
│   ├── src/                      # Controllers, filters, TOTP, main.cpp
│   ├── static/                   # Preserved historical static assets
│   ├── CMakeLists.txt
│   ├── config.json
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .clang-format
│   └── package-lock.json
├── docs/
│   ├── financial-foundation.md
│   └── legacy-wallet.md
├── schema.sql                    # Preserved PostgreSQL schema
├── docker-compose.yml            # Legacy profile
├── docker_walkthrough.md
├── install-run.bat
├── run.bat
├── build-prod.bat
├── run-legacy.bat
├── backup.bat
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.json
├── tsconfig.local.json
├── vite.config.ts
├── vite.config.js
├── eslint.config.mjs
├── index.html
├── .env.example
├── .gitignore
├── README.md
└── edit.md
```



## 3. System architecture

```mermaid
flowchart TD
    A["User Interface"]
    A --> B["Home / Login / Registration / Recovery"]
    A --> C["Dashboard / Demo Transactions"]
    A --> D["Settings / QR Code Auth (MFA)"]
    A --> E["Financial Records (owner only)"]

    B --> P["Same-origin API requests"]
    C --> P
    D --> P
    E --> P
    P --> F["Vite proxy in development / Fastify static UI in local build"]
    F --> G["Fastify REST API :5151"]
    G --> H["Host, origin and request guard"]
    H --> I["Identity and session checks"]
    I --> J["TOTP and account security"]
    I --> K["Demo wallet service"]
    I --> L["Financial ledger service"]
    L --> M["Zod validation and Drizzle ORM"]
    J --> N[("SQLite: local_users / local_tokens")]
    K --> O[("SQLite: demo_wallet_entries")]
    M --> Q[("SQLite: accounts / journal / audit_events")]
    N --> R["bankara.sqlite"]
    O --> R
    Q --> R
    R --> S["Local backup command"]
```


### Application and authentication flow

```mermaid
flowchart TD
    A["Open Bankara homepage"] --> B["Login or register"]
    B -->|Register| C["Create SQLite user and local verification link"]
    C --> B
    B -->|Login| D["Validate password and lockout"]
    D -->|Invalid| B
    D -->|Valid| E{"TOTP enabled?"}
    E -->|Yes| F["Short-lived MFA challenge"]
    F --> G["Validate authenticator code"]
    G -->|Valid| H["Issue HTTP-only session cookie"]
    G -->|Invalid| F
    E -->|No| H
    H --> I["Original protected dashboard"]
    I --> J["Demo wallet / transactions"]
    I --> K["Settings / MFA / password change"]
    I --> L{"Financial owner?"}
    L -->|Yes| M["Financial Records"]
    M --> N["Account register / journal / summary"]
    I --> O["Logout and revoke session"]
    O --> B
```

### Financial recording flow

```mermaid
flowchart LR
    A["Create account with opening balance"] --> B["Record completed income, expense or transfer"]
    B --> C["Validate amount, currency and account direction"]
    C --> D["Record journal rows and creation audit event atomically"]
    D --> E["Calculate exact balances by currency"]
    E --> F["Display records and summary"]
    F -. "Future phases" .-> G["Reconcile / allocate / audit / report"]
```

### Spreadsheet Integration and Currency conversion (frankfuther.dev)

```mermaid
flowchart LR
  UI[User Interface] --> API[Fastify APIs]
  API --> FX[currency.ts]
  FX --> Frankfurter[Frankfurter.dev reference rates]
  FX --> DB[(SQLite and rate cache)]
  API --> Sync[spreadsheet.ts validation and revision check]
  Sync --> Excel[Local Excel workbook]
  Sync --> Google[Optional Google Sheets API]
  Sync --> DB
  DB --> Audit[Financial audit records]
```

### Financial calculation rules

- Store exact integer minor units, capped per record at 10^12 minor units. PHP, USD and EUR use two decimal places; JPY uses zero.
- Compute totals using BigInt and return aggregate minor-unit amounts as strings.
- Recorded balance = opening balance + incoming movements − outgoing movements.
- Net cash flow = recorded income − recorded expenses; opening balances and internal transfers are excluded.
- Report each currency independently; no conversion rates or combined currency totals.
- Creation and corresponding financial audit events are committed atomically.
- The summary spans all recorded dates, not a reconciled as-of period. Negative recorded balances are allowed.
- The journal is not a formal double-entry general ledger. Corrections, evidence verification, reconciliation and full audit review remain future work.

## 4. SQLite database design

```mermaid
erDiagram
    LOCAL_USERS ||--o{ LOCAL_TOKENS : owns
    LOCAL_USERS o|--o{ DEMO_WALLET_ENTRIES : sends
    LOCAL_USERS ||--o{ DEMO_WALLET_ENTRIES : receives
    ACCOUNTS o|--o{ JOURNAL : source
    ACCOUNTS o|--o{ JOURNAL : destination
    ACCOUNTS {
        text id PK
        text name
        text institution
        text kind
        text currency
        integer opening_minor
        text created_at
    }
    JOURNAL {
        text id PK
        text kind
        text currency
        integer amount_minor
        text source_id FK
        text destination_id FK
        text category
        text description
        text occurred_on
        text reference
        text created_at
    }
    AUDIT_EVENTS {
        text id PK
        text entity
        text entity_id
        text action
        text new_value
        text created_at
    }
    LOCAL_USERS {
        text id PK
        text email UK
        text password_hash
        integer is_owner
        integer email_verified
        text mfa_secret
        integer mfa_enabled
        integer last_totp_step
        integer failed_attempts
        integer lock_until
        integer disabled
    }
    LOCAL_TOKENS {
        text digest PK
        text user_id FK
        text purpose
        integer expires_at
        text pending_hash
    }
    DEMO_WALLET_ENTRIES {
        text id PK
        text sender_id FK
        text receiver_id FK
        integer amount_minor
        text created_at
    }
```

Audit events refer logically to accounts or journal rows through entity/entity_id rather than a foreign key. The financial register is a single-owner dataset: owner access is enforced by the API, not per-row user IDs. The demo wallet is per-user and has no balance effect on the financial register.

| Migration | Contents |
| --- | --- |
| 001 | accounts, journal, audit_events; financial constraints and indexes |
| 002 | local_users, local_tokens, demo_wallet_entries; identity constraints and indexes |

SQLite foreign keys, WAL and a busy timeout are enabled. Schema versions are tracked using `PRAGMA user_version`; migrations run in an immediate transaction. Existing PostgreSQL data is not imported or wiped.

## 5. REST API reference (Node.js mode)

Base URL: `http://127.0.0.1:5151`. During Vite development, use relative `/api/...` paths at `http://127.0.0.1:3000`. Except for health, API calls require the `x-bankara-local: 1` request header. Browser code uses `apiFetch` to supply it in local mode. Send JSON for request bodies. Protected requests additionally require the HTTP-only session cookie issued by login/MFA completion. The header is a browser guard, not an authentication credential.

### Authentication and profile

| Method | Endpoint | Access | Request body / behavior |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | email, password; creates user and local verification link |
| POST | `/api/auth/login` | Public | email, password; session or MFA challenge |
| POST | `/api/auth/mfa-login` | Challenge | mfa_token, code |
| POST | `/api/auth/logout` | Cookie if present | Revokes current session and clears cookie |
| GET | `/api/auth/profile` | Session | email, email_verified, mfa_enabled, is_owner |
| POST | `/api/auth/verify-email` | Verification token | token |
| POST | `/api/auth/resend-verification` | Session | Creates new verification link |
| POST | `/api/auth/forgot-password` | Public | email; local reset link if user exists |
| POST | `/api/auth/reset-password` | Reset token | token, new_password |
| POST | `/api/auth/request-password-change` | Session | current_password, new_password |
| POST | `/api/auth/confirm-password-change` | Change token | token |
| DELETE | `/api/auth/delete-account` | Session | password; demo-user deactivation only |

### Multi-factor authentication

| Method | Endpoint | Access | Request body / behavior |
| --- | --- | --- | --- |
| POST | `/api/mfa/setup` | Session | Returns secret and otpauth URI for QR enrollment |
| POST | `/api/mfa/verify` | Session | code; enables MFA and rotates session |
| GET | `/api/mfa/status` | Session | Returns mfa_enabled |
| POST | `/api/mfa/disable` | Session | password; disables MFA and rotates session |

### Demo wallet (simulated USD)

| Method | Endpoint | Access | Request body / behavior |
| --- | --- | --- | --- |
| GET | `/api/balance` | Session | Calculated demo wallet balance, decimal string |
| GET | `/api/transactions` | Session | Demo transaction history |
| POST | `/api/transfer` | Session | email, amount (decimal string); simulated transfer |
| POST | `/api/demo-funds` | Session | Adds simulated USD 100, never personal funds |

### Personal financial records

| Method | Endpoint | Access | Request body / behavior |
| --- | --- | --- | --- |
| GET | `/api/accounts` | Financial owner | Accounts and calculated balances |
| POST | `/api/accounts` | Financial owner | name, institution (optional), kind, currency, openingMinor |
| GET | `/api/journal` | Financial owner | Recorded movements, newest transaction date first |
| POST | `/api/journal` | Financial owner | kind, currency, amountMinor, sourceId, destinationId, category, description, occurredOn, reference (optional) |
| GET | `/api/summary` | Financial owner | Balance, income, expense and net flow grouped by currency |
| GET | `/api/health` | Public local | Backend health/status |

**Total:** 26 method/path combinations: 12 authentication, 4 MFA, 4 demo wallet, 5 financial register/summary and 1 health.

Example account input (synthetic data):

```json
{
  "name": "Example Cash",
  "institution": "",
  "kind": "cash",
  "currency": "PHP",
  "openingMinor": 100000
}
```

Journal kinds: income (destination only), expense (source only), transfer (two distinct owned accounts of the same currency). Use JSON null for unused account IDs. Amounts are positive integer minor units, and dates are YYYY-MM-DD.

Errors include invalid inputs (400), authentication required (401), forbidden access/host/origin (403), account conflicts (409), rate limits or account lockout (429), and generic server errors (500). No real banking integration is present.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/allocation/preview` | Financial owner | Read-only period cash-flow and allocation calculation |

Input: currency, from/to (inclusive YYYY-MM-DD), additionalDeductionsMinor, outstandingMinor, reservesMinor (unsigned integer strings), and categories (unique name and integer basisPoints, total 10000). The backend reads actual journal movements, excludes transfers and other currencies, subtracts manually supplied commitments/reserves once, floors the distribution base at zero, and allocates every minor unit deterministically. The remainder may be negative; the distribution base never is. This is a draft planning calculation, **not a verified available surplus** or a transfer. It does not save a policy or execute an allocation. Opening balances and unrecorded transactions are not included in the period calculation.

```mermaid
flowchart LR
    A[Carbon financial dashboard] --> B[Owner session]
    B --> C[Period journal query]
    C --> D[Recorded income less paid expenses]
    D --> E[Subtract additional commitments and reserves]
    E --> F[Nonnegative planning amount]
    F --> G[User-defined percentages total 100%]
    G --> H[Exact minor-unit distribution preview]
```

New files: src/pages/FinancialDashboard.tsx, FinancialDashboard.css, LegacyWalletDashboard.tsx, SettingsLayout.css; nodejs/src/allocation.ts; nodejs/test/allocation.test.ts. Settings uses a responsive card grid and fixed dashboard navigation. Existing SQLite schema is unchanged. Policy persistence, actual execution, reconciliation and available-balance verification remain future work.

Verification: run `pnpm run build:backend`, `pnpm test`, `pnpm run build` and manually inspect Dashboard and Settings at desktop/mobile sizes. No new packages are required.

### Added REST endpoints (financial owner + local guard)

32 method/path combinations in the revised Node.js API: the original 26, allocation preview, cash-flow history, and the four endpoints below.

| Method | Endpoint | Body |
| --- | --- | --- |
| POST | /api/currency/convert | base, quote, amountMinor (string), refresh |
| POST | /api/spreadsheets/export | source (excel/google), replace, consent |
| POST | /api/spreadsheets/preview | source, consent |
| POST | /api/spreadsheets/apply | source, consent, token, reason |

### Added architecture

```mermaid
flowchart LR
  UI[Original Carbon UI] --> API[Fastify owner-only APIs]
  API --> FX[currency.ts]
  FX --> Frankfurter[Frankfurter reference rates]
  FX --> DB[(SQLite and rate cache)]
  API --> Sync[spreadsheet.ts validation and revision check]
  Sync --> Excel[Local Excel workbook]
  Sync --> Google[Optional Google Sheets API]
  Sync --> DB
  DB --> Audit[Financial audit records]
```

New files: nodejs/src/currency.ts, spreadsheet.ts, google-sheets.ts, integrations.ts; nodejs/migrations/003_currency_sync.sql; nodejs/test/integrations.test.ts; src/pages/CurrencyConverter.tsx and SpreadsheetSync.tsx. Existing login and financial route files updated.

### Verification

Run the local revision installer with --audit-only --verify after dependencies are available and the application has started once (migration applied). The report in .git/bankara-final-audit.md inventories source paths, checks actual database integrity and foreign keys in read-only mode, records build/typecheck/test/lint outcomes and highlights missing modules. No secret values, personal records or database contents are printed. Build/tests and live Google/Frankfurter connections must be verified on Windows; full reconciliation, recurring obligations, asset/liability registers, allocation history and portfolio features remain incomplete.


## Local navigation, startup and sample-data revision

- Navigation: Dashboard (Dashboard), Journal (Document), Accounts (DataTable), Sync (Renew), Settings (Settings). Routes are unchanged, including /spreadsheets. Existing login, TOTP, settings and financial calculation rules are preserved. Dashboard text is shorter; the example allocation is labelled as a sample and never presented as actual holdings. The monthly chart and six-row pagination remain expanded.
- Normal development: pnpm run dev:all (also run.bat). The API is started first, including database migration; Vite starts only after /api/health succeeds. Frontend HMR remains enabled; restart the launcher after backend source changes (or use the existing backend watch command separately). Both local ports 3000 and 5151 must be free.
- Sample data: stop the normal application, then in Git Bash run: read -rsp "Test password: " PW && echo && BANKARA_TEST_EMAIL='your-test-email@example.test' BANKARA_TEST_PASSWORD="$PW" pnpm run test:data; unset PW
- The sample launcher creates a NEW isolated nodejs/data/test-<timestamp>/bankara-test.sqlite; it does not modify or copy bankara.sqlite. It seeds nine accounts, 228 journal entries, 237 financial creation audit events and 12 months of income and expenses for PHP, USD, GBP, CHF, EUR and JPY. No record-name test prefixes. Google credentials are removed from sample subprocesses. It starts Vite only after the isolated API listens, checks login/owner, accounts, journal, summary arithmetic, monthly reports and same-currency conversion through the actual Vite proxy, then prints BANKARA_BROWSER_API_VERIFIED. The sample launcher identifies its isolated database in the terminal. Use a private window at http://127.0.0.1:3000/login after this marker. Ctrl+C stops both processes; normal run.bat opens the normal database (not the sample records). Do not use synthetic data for real financial planning.
- Audit: stop the app and run the installer with --audit-only --verify. Report .git/bankara-final-audit.md contains source inventory, static indicators, actual read-only database checks, and build/typecheck/test/lint statuses. Historical v2 test databases may be reported as old; audit does not migrate or delete them. Review failures before calling the application verified. Live exchange rate retrieval, Google Sheets setup, browser rendering, backup restoration, recurring obligations, reconciliation, asset/liability and persistent allocation history are not certified by this installer.


## Capital overview and register pagination

- Dashboard: large dynamic welcome email; blue Total capital card uses the sum of recorded balances in the reporting currency only, including opening balances and all recorded movements. This is neither converted multi-currency wealth nor available surplus. The Total balance KPI repeats this amount; Total income received, Total expenses paid and Net cash flow are separate all-date journal totals. Transfers between owned accounts do not count as income or expense.
- Settings → Set currency: PHP, USD, GBP, CHF, EUR or JPY; account-scoped browser storage, defaults to PHP, persists on this browser/origin, does not modify the database or transaction currencies. Dashboard reporting and planner follow the preference. The currency converter remains separate.
- Allocation strip: actual entered draft shares only; no sample loader or fictional percentages. The 100% rule is still enforced for allocation calculations.
- Total cash-flow trend: shows the latest 12 months through today's local date, not the planner end date. Date label is As of Month Day, Year (currency); refreshes on local date rollover, focus and visibility change. Monthly table stays expanded.
- Journal and Accounts: client-side pagination with 10/25/100 rows, first/previous/current/next/last controls, row range and empty state; row-size change resets to page 1; page is clamped when data shrinks. Full account list remains available for transaction forms.
- Sync: Import or export data title. Spreadsheet export/preview/apply rules unchanged. Sample indicator removed from dashboard by request; isolated sample launcher still prints the mode and database path. Do not confuse a sample session with real records.
- No schema migration or financial-record changes. To audit the installed source and databases, stop the app and run this installer with --audit-only --verify; see .git/bankara-final-audit.md. The report distinguishes local checks from incomplete modules and manual browser/Google/Frankfurter/backup-restore tests.

## Table search and display refinement (corrected)

- Dashboard: welcome heading spacing; compact Total Capital card without the repeated balance caption or Settings shortcut. Reporting currency remains in Settings.
- Monetary display: symbols only (PHP ₱, USD $, GBP £, CHF with a space, EUR €, JPY ¥). JPY retains zero decimal places. Currency columns and selectors retain ISO codes. Exact integer ledger arithmetic is unchanged.
- Accounts and Journal: search all loaded rows by displayed fields before pagination, including account names in journal rows. Rows per page (10/25/100) is above each table on the right; footer retains result count and navigation. Search changes reset to the first page.
- Monthly cash-flow table: search by month name, YYYY-MM, displayed amounts, currency or record count; chart remains the complete 12-month series. No-match state and counts use the filtered results.
- Search is local, case-insensitive, matches all whitespace-separated terms, and does not change stored financial records.
- Sample mode: pnpm run test:data starts an isolated database; normal pnpm run dev:all starts bankara.sqlite. The sample allocation strip has a synthetic target (not a saved financial policy); normal mode starts with an empty draft. The sample launcher verifies the allocation preview if it matches the supported launcher version.
- Installer uses syntax-tree matching for the cash-flow pagination count, and --diagnose inspects normal and sample SQLite files without changing records.

<!-- bankara-final-ui-spacing-v1 -->
### Authentication and allocation UI

The authentication card uses square corners, no decorative top stripe, and extra spacing before the submit button. The allocation editor no longer displays a redundant progress strip; the allocation breakdown and percentage validation remain unchanged.

<!-- bankara-settings-organization-v1 -->
### Settings layout

Settings uses two equal-width cards per row on desktop: Personal Information with Change Password, followed by Set currency with Security Options. The Danger Zone and any email-verification banner span the full row. Smaller screens use a single column. Settings content scrolls independently beneath the Carbon header and sidebar; all existing account actions and preferences are preserved.


## 7. Windows setup and commands


## 8. Security, ownership and backups

The default API binds to localhost, checks host and origin, requires a custom browser header and does not enable CORS. Passwords are hashed using scrypt; session tokens are random, stored as SHA-256 digests, and delivered using HTTP-only SameSite=Strict cookies. Sessions expire after 24 hours, and MFA challenges after five minutes. TOTP uses six digits and a 30-second time step, with replay checks. Password changes and MFA state changes revoke or rotate sessions. Login attempts are limited.

The first registered account is the sole financial owner; later registrations are demo-only. The owner cannot be deleted through the application; demo accounts may be deactivated after password confirmation, with records retained. This differs from the old UI's deletion wording and avoids orphaning the personal register.

Verification/recovery links appear in the private server console rather than being sent by email; they do not independently prove email ownership. Do not share the console or tokens. SQLite files and TOTP secrets are not encrypted at rest; use private OS access and disk protection. The system is not intended for remote or public deployment.

Database: `nodejs/data/bankara.sqlite`. Backups: `nodejs/backups/`. Both folders are ignored by Git. Run `backup.bat` to use SQLite's online backup API. Restoration is manual and untested: stop all processes, preserve the existing database and its sidecars, verify the backup independently, then restore. Never copy only the live WAL-mode main database file.

The original PostgreSQL accounts, passwords, MFA secrets and transaction records have not been migrated. New local accounts must be registered. Legacy stack: `run-legacy.bat`; stop using `pnpm run legacy:stop:backend`. See [legacy documentation](docs/legacy-wallet.md).


## 10. Verification and limitations

- Vitest financial and authentication test cases have been committed, not confirmed passing.
- Dependency resolution, lockfile generation, type checks, Vite build, browser flows, backup/restore and security review must pass before use with real records.
- Legacy runtime has not been retested. Historical tracked IDE/build artifacts still exist in the preserved tree.
- No actual transfers, external email delivery, bank integration, encryption-at-rest or PostgreSQL data migration is claimed.
- For design and acceptance criteria see [financial foundation notes](docs/financial-foundation.md). For the complete dated record of changes see [edit.md](edit.md).


### Legacy architecture (optional)

```mermaid
flowchart LR
    A["Original React UI"] --> B["Vite --mode legacy"]
    B --> C["Drogon C++ API :5150"]
    C --> D[("PostgreSQL")]
    E["Docker Compose legacy profile"] --> C
    E --> D
```



### Windows setup
- Node.js 22.12+ (22 or 24 LTS recommended) and pnpm 10+.
- First setup: run `install-run.bat` (installs dependencies, checks backend types and runs tests, then starts dev servers). Native better-sqlite3 may require Windows C++ build tools if a compatible prebuilt binary is unavailable.
- Development: `run.bat`, open http://127.0.0.1:3000.
- Local built UI: `build-prod.bat`, open http://127.0.0.1:5151.
- Stop the process with Ctrl+C. No Docker or PostgreSQL needed for the default mode.
- The existing pnpm lockfile predates these dependency changes. The first successful install updates it; review and commit the resulting lockfile before using frozen installs.
- `pnpm test`, `pnpm run build:backend`, `pnpm lint`, `pnpm format` cover the new code.

### Local financial records
Create an account with a known opening balance, then record completed income, expense or same-currency internal transfer movements. All amounts are stored as integer minor units; computed totals use bigint and API aggregate amounts are decimal strings. PHP, USD, GBP, CHF, EUR and JPY are the initial supported currencies; no silent conversion or combined currency totals. Amounts are capped per record at 10^12 minor units. Recorded balances may be negative and are not externally verified. Internal transfers change account balances without changing total income/expenses. No real funds are moved.

SQLite file: `nodejs/data/bankara.sqlite`. Schema migration 001 is applied at first startup and tracked by SQLite user_version. Accounts/journal creation and their structured audit events are atomic. Existing PostgreSQL data is not imported; it remains untouched. Corrections, editing, cancellation, reconciliation and audit review UI are not implemented yet. Do not enter production financial data until build, tests, backup restore and local security review pass.

Run `backup.bat` to create a uniquely named SQLite online backup under `nodejs/backups/`. Keep copies somewhere private; neither the database nor backup files are encrypted by this application. Restore is a manual, untested operation: stop all processes and preserve the current database plus any sidecars before replacing it with a verified backup. Do not copy just a live WAL-mode database file. Data and backup folders are ignored by Git.

### Security and scope
The new API binds to 127.0.0.1:5151. Host/origin and custom-header checks protect the intended browser flow; no CORS is enabled. Local mode trusts the operating-system user and is not password-protected or suitable for shared machines, remote access or public deployment. Use a private OS account and disk protection. Legacy auth/MFA remains in the legacy code; no claim is made that it protects local mode.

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


## Local dashboard and capital allocation preview

The default dashboard is now the original Carbon dashboard shell with a personal financial overview. The legacy wallet dashboard is available only through Vite legacy mode. The original login, registration, MFA, profile and settings behavior is retained. The local Transactions route opens the personal journal; demo wallet APIs remain available for compatibility but are not linked from the normal financial dashboard.


# Bankara — Specification and module review

Scope: reviewed the supplied Bankara requirements, previously committed source structure and previous local update source. The live Windows project is not mounted in the assistant environment. This document distinguishes coded behavior from confirmed local runtime functionality. Run the revision installer with `--audit-only --verify` for a local source inventory and actual command exit statuses; it does not upload anything. All financial records remain local. A source inventory is not a complete semantic or security audit.

## Architecture and requirements matrix

| Specification domain | Existing/revised functionality | Gap or verification needed |
| --- | --- | --- |
| Identity | Original React login, registration, QR/TOTP setup, MFA challenge, settings, logout; Fastify sessions and local SQLite users | Verify browser flows, lockouts, password reset/change, token expiry and replay; local console links are not email delivery; secrets not encrypted at rest |
| Account register (4.3) | Account name, institution, type, currency, opening and derived recorded balance; Accounts-only route | Status, opening balance date, reconciliation history, evidence and valuation/liquidity classification missing |
| Transaction journal (4.4) | One Journal route for completed income, expenses and same-currency transfers, date, category, reference, account associations; creation audit | Posting date, verification, document references, corrections/reversals, duplicate detection, adjustments, allocation links and investment movements pending |
| Income (4.1) | Income journal entries, category, received date and account, exact recorded amounts and monthly reporting | Separate expected/gross/net amounts, income source, deductions, payment method, recurring classification and verification missing |
| Expenses (4.2) | Paid expense entries with categories and source account | Structured mandatory/discretionary classification, expected amounts, due/settlement dates, obligations, evidence and budget variance missing |
| Recurring obligations (4.6) | Manual outstanding-commitment input in allocation preview only | Obligation register, payment schedule, linked settlement, reminders and status not implemented |
| Assets/liabilities (4.5) | Recorded financial account balances only | Noncash assets, debt, valuation history, net worth and liquidity reporting not implemented |
| Allocation policy (5.1) | Configurable draft categories, basis points and 100% validation, immediate visual strip | Effective dates, destination links, limits, priority, persistent policy versions missing |
| Available surplus (5.2) | Period income minus recorded expenses and manually supplied additional deductions, outstanding commitments and reserves; exact preview | Not verified against actual liquid account balances; no structured commitment records or reserve register, gross/net distinction or automatic duplicate deduction checks |
| Allocation execution/adherence (5.3–5.4) | Exact minor-unit preview with deterministic rounding and explicit no execution | Saved proposal and actual movement links, history, variance and adherence not implemented |
| Reconciliation/verification (6.1–6.2) | Recorded/unverified labels and optional transaction reference | Statement import, evidence, balance comparisons, verification status and exception resolution missing |
| Audit trail/exceptions (6.3–6.4) | Atomic creation audit rows for financial account and journal creation | Audit browsing, before/after changes, correction records, reconciliation events, duplicate/overdue/variance exceptions missing |
| Cash-flow reporting (7.1) | Recorded currency-specific summary and new trailing 12-month income, expense and net trend with exact monthly table | Period drill-down to individual source entries, reconciled totals, recurring vs discretionary grouping and annual reports missing |
| Net worth/savings (7.2–7.3) | No verified net-worth or savings report | Valuations, liabilities, reserve goals and savings rate definition required |
| Allocation analysis (7.4) | Live draft target percentages and proposed amount calculation | Actual percentages, historical comparison and adherence missing |
| Portfolio/forecasting (7.5–7.6) | No implementation or fabricated market data | Portfolio quantities/cost basis, valuations, returns and forecasting assumptions pending |
| Spreadsheets (8) | ExcelJS dependency available | Validated import/export, preview/deduplication, reports and workbooks not implemented |
| UI (10) | Original Carbon shell; Dashboard/Accounts/Journal distinct; allocation bar below welcome and recorded trend; original Settings | Local desktop/mobile visual checks, keyboard interactions and full drill-through pending |
| Architecture/security (11–13) | Local Fastify/SQLite, Drizzle ledger, exact minor units, Zod, owner checks, migrations, backup script, no automatic real movements | Verify dependency install, full runtime, security controls, backup restore; full frontend type coverage is not provided by scoped typecheck; unencrypted local storage |

## Design decisions and rules

- Dashboard is an analysis and planning view, not a second journal. Accounts owns account creation and balances; Journal owns transaction creation and chronological history. The routes retain `/financial` and `/transactions` for compatibility, but they no longer share nested tabs.
- The segmented horizontal bar shows target percentages, not historical returns or actual account holdings. An example from the requirements is visibly labelled until the user assigns their own shares; no sample funds are created. The line chart plots monthly recorded cash flow, not diversification over time or forecasts.
- All backend financial calculations use integer minor units/BigInt. Chart coordinates alone use numeric display approximations; exact strings are shown in the tooltip/table. Report includes exactly 12 months ending at the selected date; the current partial month is bounded by that date.
- The cash-flow endpoint creates no records and uses the existing owner session. It excludes transfers, opening balances, other currencies and dates after the report end date. Empty months mean no recorded movements, not verified inactivity.
- Allocation remains a draft planning preview. No policy version, execution or transaction is silently persisted, no asset selection advice is provided, and no balance is labelled verified available surplus.
- Existing legacy C++/PostgreSQL, simulated wallet code, auth and TOTP are preserved. Do not use the demo balance for real financial reports.

## Acceptance checks and development order

1. Stop running servers. Apply the local update after a dry run. Review the listed source changes and private backup manifest.
2. Run `pnpm run build:backend`, `pnpm run typecheck:local`, `pnpm test` and `pnpm run build`. The installer can run these with `--audit-only --verify`; its report is stored under `.git/bankara-module-verification.md`. A nonzero result must be investigated; no successful compile/test is assumed.
3. With test accounts only, open Dashboard and check the illustration is explicitly labelled; load the sample, edit percentages, check over/under totals, calculate against synthetic journal entries; verify no records are created by preview. Test small screens and keyboard navigation.
4. Open Accounts and confirm no Journal form or Overview tabs; create an example account. Open Journal and confirm no duplicate account register or Overview tabs. Create test income, expense, transfer; verify monthly chart and exact table use only relevant currency and dates. Confirm direct routes require owner session.
5. Confirm registration/login, logout, TOTP setup and replay rejection, verification/recovery and settings layout. Test against a disposable database, not actual personal records. Test backups and restoration separately before entering sensitive data.
6. Next implement accounting foundation: correction/reversal semantics, structured obligations with settlement linkage, account opening dates, assets/liabilities. Then statement reconciliation, audit review and exception tracking. Only then rely on a verified surplus engine, versioned policies, proposals/executions/adherence, full reporting, portfolio and spreadsheet workflows. Do not mark modules complete merely because a view or schema exists.
