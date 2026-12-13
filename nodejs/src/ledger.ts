import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { accounts, journal, auditEvents } from './schema.js';
import { accountInput, entryInput } from './validation.js';
import type { Store } from './db.js';

export class LedgerError extends Error {}
export function ledger({ db, sqlite }: Store) {
  function createAccount(input: z.infer<typeof accountInput>) {
    const row = { ...accountInput.parse(input), id: randomUUID(), createdAt: new Date().toISOString() };
    return sqlite.transaction(() => {
      db.insert(accounts).values(row).run();
      db.insert(auditEvents).values({ id: randomUUID(), entity: 'account', entityId: row.id, action: 'create', newValue: JSON.stringify(row), createdAt: row.createdAt }).run();
      return row;
    }).immediate();
  }
  function createEntry(input: z.infer<typeof entryInput>) {
    const row = { ...entryInput.parse(input), id: randomUUID(), createdAt: new Date().toISOString() };
    return sqlite.transaction(() => {
      for (const id of [row.sourceId, row.destinationId]) {
        if (!id) continue;
        const account = db.select().from(accounts).where(eq(accounts.id, id)).get();
        if (!account || account.currency !== row.currency) throw new LedgerError('Account not found or currency mismatch');
      }
      db.insert(journal).values(row).run();
      db.insert(auditEvents).values({ id: randomUUID(), entity: 'journal', entityId: row.id, action: 'create', newValue: JSON.stringify(row), createdAt: row.createdAt }).run();
      return row;
    }).immediate();
  }
  function listAccounts() {
    return sqlite.transaction(() => {
      const list = db.select().from(accounts).all();
      const balances = new Map(list.map(a => [a.id, BigInt(a.openingMinor)]));
      for (const row of db.select().from(journal).all()) {
        const amount = BigInt(row.amountMinor);
        if (row.sourceId) balances.set(row.sourceId, balances.get(row.sourceId)! - amount);
        if (row.destinationId) balances.set(row.destinationId, balances.get(row.destinationId)! + amount);
      }
      return list.map(a => ({ ...a, balanceMinor: balances.get(a.id)!.toString() }));
    })();
  }
  function summary() {
    return sqlite.transaction(() => {
      const totals = new Map<string, { balance: bigint; income: bigint; expense: bigint }>();
      const get = (c: string) => {
        if (!totals.has(c)) totals.set(c, { balance: 0n, income: 0n, expense: 0n });
        return totals.get(c)!;
      };
      for (const a of listAccounts()) get(a.currency).balance += BigInt(a.balanceMinor);
      for (const row of db.select().from(journal).all()) {
        if (row.kind === 'income') get(row.currency).income += BigInt(row.amountMinor);
        if (row.kind === 'expense') get(row.currency).expense += BigInt(row.amountMinor);
      }
      return Array.from(totals, ([currency, t]) => ({ currency, balanceMinor: t.balance.toString(), incomeMinor: t.income.toString(), expenseMinor: t.expense.toString(), netFlowMinor: (t.income - t.expense).toString() }));
    })();
  }
  return { createAccount, createEntry, listAccounts, summary, listEntries: () => db.select().from(journal).orderBy(desc(journal.occurredOn), desc(journal.createdAt), desc(journal.id)).all() };
}
