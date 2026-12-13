# BANKARA
## Personal Financial Auditing, Management and Capital Allocation System

Bankara is a locally operated, single-owner financial information system for organizing personal financial records, reviewing cash movements, reconciling balances, and ultimately managing capital allocation. It is not a bank, payment processor, trading platform or cloud finance service.

**Operating cycle:** Record → Classify → Reconcile → Analyze → Allocate → Monitor → Audit → Report.

**Development status:** Stage 1 (financial foundation) and the original wallet/authentication migration are coded; installation, compilation, runtime, security and restore validation remain pending. See [edit.md](edit.md) for the dated, commit-by-commit development log.

## 1. Application modes

| Mode | Frontend | Backend | Database |
| --- | --- | --- | --- |
| Default local mode | Original React pages, IBM Carbon styling and router, plus Financial Records | Node.js / Fastify | SQLite |
| Legacy mode (opt-in) | Same original React wallet pages | C++ / Drogon | PostgreSQL / Docker Compose |

The original homepage, login, registration, TOTP challenge, QR-code enrollment, dashboard, transaction history, settings and password recovery interfaces remain the primary experience. Financial Records is an additional protected sidebar entry for the first registered owner.

The demo wallet is a simulation and is stored separately from the personal financial journal. No actual funds are transferred or minted. The existing C++ source, PostgreSQL schema, Docker configuration and original frontend files remain in the repository.

## 2. Technology stack

| Layer | Technology |
| --- | --- |
| User interface | React 18, TypeScript, IBM Carbon React/Styles/Icons |
| Routing | React Router |
| Build and development | Vite, pnpm workspace, concurrently |
| API state and tables | TanStack Query, TanStack Table (financial records) |
| MFA presentation | qrcode.react |
| Backend | Node.js, TypeScript, Fastify |
| Validation | Zod |
| Database | SQLite, better-sqlite3 |
| Data access | Drizzle ORM (financial ledger); parameterized SQLite statements (identity and demo wallet) |
| Identity | Node crypto scrypt, hashed opaque session tokens, TOTP/HMAC-SHA1 |
| Testing | Vitest |
| Quality tools | TypeScript strict mode, ESLint, Prettier |
| Future reporting/spreadsheets | Recharts, ExcelJS (dependencies added, not integrated yet) |
| Preserved legacy stack | Drogon, C++, CMake, PostgreSQL, Docker Compose |

## 3. System architecture

```mermaid
flowchart TD
    A["Original React and IBM Carbon UI"]
    A --> B["Home / Login / Registration / Recovery"]
    A --> C["Dashboard / Demo Transactions"]
    A --> D["Settings / QR Enrollment / MFA"]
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

### Legacy architecture (optional)

```mermaid
flowchart LR
    A["Original React UI"] --> B["Vite --mode legacy"]
    B --> C["Drogon C++ API :5150"]
    C --> D[("PostgreSQL")]
    E["Docker Compose legacy profile"] --> C
    E --> D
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
    C --> D["Commit journal row and creation audit event atomically"]
    D --> E["Calculate exact balances by currency"]
    E --> F["Display register and summary"]
    F -. "Future phases" .-> G["Reconcile / allocate / audit / report"]
```

## 4. Directory structure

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

## 6. SQLite database design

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

### Financial calculation rules

- Store exact integer minor units, capped per record at 10^12 minor units. PHP, USD and EUR use two decimal places; JPY uses zero.
- Compute totals using BigInt and return aggregate minor-unit amounts as strings.
- Recorded balance = opening balance + incoming movements − outgoing movements.
- Net cash flow = recorded income − recorded expenses; opening balances and internal transfers are excluded.
- Report each currency independently; no conversion rates or combined currency totals.
- Creation and corresponding financial audit events are committed atomically.
- The summary spans all recorded dates, not a reconciled as-of period. Negative recorded balances are allowed.
- The journal is not a formal double-entry general ledger. Corrections, evidence verification, reconciliation and full audit review remain future work.

## 7. Windows setup and commands

Prerequisites: Node.js 22.12+ (22 or 24 LTS recommended), pnpm 10+, Git. First-time dependency installation requires internet. Native better-sqlite3 may require Windows C++ build tools if no compatible prebuilt binary is available.

Clone the development branch into a separate folder using Git Bash:

```bash
cd /c/projects
git clone -b bankara/local-financial-foundation https://gitlab.com/zeta515505/void.git bankara-audit
cd bankara-audit
node -v
pnpm -v
./install-run.bat
```

For an existing clone: `git pull origin bankara/local-financial-foundation`. The first successful install regenerates the existing outdated pnpm lockfile; review and commit the regenerated lockfile.

| Script | Purpose |
| --- | --- |
| install-run.bat | Install dependencies, check backend and local frontend types, run tests and start dev |
| run.bat | Start Vite and Fastify development processes |
| build-prod.bat | Type-check, build frontend, serve built UI with Fastify |
| backup.bat | Create a uniquely named SQLite backup |
| run-legacy.bat | Opt in to original Drogon/PostgreSQL mode; Docker Desktop required |

| Service | Local URL |
| --- | --- |
| Vite development | http://127.0.0.1:3000 |
| Fastify API and built UI | http://127.0.0.1:5151 |
| Vite preview | http://127.0.0.1:4173 |
| Legacy Drogon | http://127.0.0.1:5150 |

Manual setup/verification:

```bash
pnpm install --no-frozen-lockfile
pnpm run build:backend
pnpm run typecheck:local
pnpm test
pnpm run build
pnpm run dev:all
```

Quality tools: `pnpm lint` and `pnpm format` target the new code. The scoped frontend type check covers the financial workstation, not all preserved pages. Stop running servers using Ctrl+C.

## 8. Security, ownership and backups

The default API binds to localhost, checks host and origin, requires a custom browser header and does not enable CORS. Passwords are hashed using scrypt; session tokens are random, stored as SHA-256 digests, and delivered using HTTP-only SameSite=Strict cookies. Sessions expire after 24 hours, and MFA challenges after five minutes. TOTP uses six digits and a 30-second time step, with replay checks. Password changes and MFA state changes revoke or rotate sessions. Login attempts are limited.

The first registered account is the sole financial owner; later registrations are demo-only. The owner cannot be deleted through the application; demo accounts may be deactivated after password confirmation, with records retained. This differs from the old UI's deletion wording and avoids orphaning the personal register.

Verification/recovery links appear in the private server console rather than being sent by email; they do not independently prove email ownership. Do not share the console or tokens. SQLite files and TOTP secrets are not encrypted at rest; use private OS access and disk protection. The system is not intended for remote or public deployment.

Database: `nodejs/data/bankara.sqlite`. Backups: `nodejs/backups/`. Both folders are ignored by Git. Run `backup.bat` to use SQLite's online backup API. Restoration is manual and untested: stop all processes, preserve the existing database and its sidecars, verify the backup independently, then restore. Never copy only the live WAL-mode main database file.

The original PostgreSQL accounts, passwords, MFA secrets and transaction records have not been migrated. New local accounts must be registered. Legacy stack: `run-legacy.bat`; stop using `pnpm run legacy:stop:backend`. See [legacy documentation](docs/legacy-wallet.md).

## 9. Development roadmap

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Financial foundation: accounts, journal, exact currency balances, creation audit | Coded; verification pending |
| 2 | Accounting: reversals, obligations, asset and liability registers | Planned |
| 3 | Auditing: statement reconciliation, evidence, exceptions, audit review | Planned |
| 4 | Capital allocation: versioned policies, available surplus, proposed/actual distributions | Planned |
| 5 | Reporting: cash flow by period, savings rate, net worth, historical reports | Planned |
| 6 | Portfolio register and valuation analytics (no trading) | Planned |
| 7 | Validated Excel imports/exports; optional Google Sheets | Planned |

## 10. Verification and limitations

- Vitest financial and authentication test cases have been committed, not confirmed passing.
- Dependency resolution, lockfile generation, type checks, Vite build, browser flows, backup/restore and security review must pass before use with real records.
- Legacy runtime has not been retested. Historical tracked IDE/build artifacts still exist in the preserved tree.
- No actual transfers, external email delivery, bank integration, encryption-at-rest or PostgreSQL data migration is claimed.
- For design and acceptance criteria see [financial foundation notes](docs/financial-foundation.md). For the complete dated record of changes see [edit.md](edit.md).
