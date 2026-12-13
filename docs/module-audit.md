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
