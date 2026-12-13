import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema.js';

export const databasePath = fileURLToPath(new URL('../data/bankara.sqlite', import.meta.url));

export function openDb(path = databasePath) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const sqlite = new Database(path);
  try {
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('busy_timeout = 5000');
    sqlite.pragma('journal_mode = WAL');
    sqlite.transaction(() => {
      const version = Number(sqlite.pragma('user_version', { simple: true }));
      if (version > 2) throw new Error('Database was created by a newer Bankara version');
      if (version === 0) {
        sqlite.exec(readFileSync(new URL('../migrations/001_foundation.sql', import.meta.url), 'utf8'));
        sqlite.pragma('user_version = 1');
      }
      if (version < 2) {
        sqlite.exec(readFileSync(new URL('../migrations/002_identity_wallet.sql', import.meta.url), 'utf8'));
        sqlite.pragma('user_version = 2');
      }
    }).immediate();
    return { sqlite, db: drizzle(sqlite, { schema }) };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
export type Store = ReturnType<typeof openDb>;
