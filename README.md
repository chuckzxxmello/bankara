<img src="https://readme-typing-svg.herokuapp.com?font=Anaheim&size=32&duration=3000&pause=1000&color=0081FB&width=1000&lines=Bankara;Financial+Auditing+and+Capital+Allocation+System" alt="Typing SVG" />

Bankara is a financial information system used for managing **personal capital allocation financial records, reviewing cash transactions, and reconciling balances**. With structured financial records for income, expenses, recurring obligations, accounts, and monthly balances to maintain traceable financial records.

![image](docs/bankara_1.png)

- Added a percentage-based capital allocation mechanisms to distribute available surplus income across configurable cash reserves, savings, and investment categories after accounting for bills, deductions, and personal expenses.
- Added financial reporting and analytics for cash flow, net worth, savings rates, allocation adherence, and capital diversification, while integrating with spreadsheet-based workflows including Microsoft Excel and Google Sheets and relational database systems for structured financial records, querying, and analysis.

![image](docs/bankara_4.png)

![image](docs/bankara_5.png)

## 1. Setup and Prerequisites

- Node.js 22.12+ (22 or 24 LTS recommended),
- pnpm 10+,
- Git.
- 'npm install' (dependencies)
- Sqlite
- **Using a windows-based operating system**

Clone the development branch into a separate folder using Git Bash:

```bash
cd /(your "projects" directory)
git clone https://github.com/chuckzxxmello/bankara.git
```

Run these batch scripts:

| Script          | Purpose                                                                         |
| --------------- | ------------------------------------------------------------------------------- |
| install-run.bat | Install dependencies, check backend and local frontend, run tests and start dev |
| run.bat         | Start Vite and Fastify development processes                                    |
| build-prod.bat  | Type-check, build frontend, serve built UI with Fastify                         |

| Service                  | Local URL             |
| ------------------------ | --------------------- |
| Vite development         | http://127.0.0.1:3000 |
| Fastify API and built UI | http://127.0.0.1:5151 |
| Vite preview             | http://127.0.0.1:4173 |
| Legacy Drogon            | http://127.0.0.1:5150 |

Manual setup:

```bash
pnpm install
pnpm run build:backend
pnpm run typecheck:local
pnpm test
pnpm run build
pnpm run dev:all
```

## 2. How it works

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

• Every amount is stored as a whole number in the currency's smallest unit, which avoids decimal rounding errors.
• PHP, USD and EUR use two decimal places, while JPY uses none.
• A single record can go up to 10^12 of those smallest units.
• Totals are calculated using BigInt, and the summed amounts are returned as text strings.
• Your recorded balance is your opening balance, plus money coming in, minus money going out.
• Net cash flow is your recorded income minus your recorded expenses. It doesn't count opening balances or transfers between your own accounts.
• Each currency is shown on its own. We don't convert between currencies or combine them into one total.
• A record and its financial audit event are saved together. Either both are saved or neither is.
• The summary covers all recorded dates, so it isn't a reconciled snapshot as of a specific day.
• Recorded balances are allowed to go below zero.
• This isn't a formal double-entry general ledger.
• Corrections, evidence checking, reconciliation and a full audit review are still to be done in the future.
