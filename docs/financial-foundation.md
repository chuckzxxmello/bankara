# Stage 1 — Financial foundation

## Purpose and rules
Accounts identify where funds are held; a journal row records one completed financial movement and one currency. An income entry has a destination only, an expense has a source only, and an internal transfer has two distinct owned accounts of the same currency. A transaction ID is generated locally. The date, category, description and optional reference are recorded. Creation events are appended to a structured audit table in the same database transaction. There is no deletion or editing endpoint.

Balance = opening balance + incoming movements - outgoing movements. Summary = account balances and income/expense totals grouped by currency. Totals span all recorded dates; dates may include future entries if entered by the user, so the summary is not an as-of report. Cash flow does not include opening balances or internal transfers. Amount validation uses integer minor units and a bounded record range; totals use BigInt. Categories are free text in this initial journal; formal register and classification policies are deferred.

## Design decisions
Single-owner local application, with separate legacy wallet mode. The browser does not write SQLite directly. No simulated funds, external transfers or automated investment actions. No automatic historical data import, exchange rate assumptions, or claimed reconciliation. SQL migrations enforce composite account/currency foreign keys and direction constraints; Drizzle provides typed query access. Opening balances are declared values, not imported evidence. Foreign-currency transfers, deductions linked to income, corrections and formal account classification require explicit domain decisions in a later phase.

## Acceptance checks
- Install dependencies and generate lockfile.
- Type-check backend and build Vite UI.
- Run API integration tests for exact balances, rejection of fractional minor units and mixed currencies, atomic audit creation and request guard.
- Manually create accounts, income, expense, transfer; refresh and restart; verify entries persist and totals agree.
- Try invalid amounts and mismatched accounts; verify no partial write.
- Create a backup and independently test restore against a separate copy before real use.
- Review local security and dependency audit; keep sensitive files out of Git.

Tests are committed, not claimed as executed in the assistant environment. The legacy stack was not retested. No proof of production readiness or completed financial audit is implied.
