import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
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
    // Backup the original file before a schema upgrade. No backup for isolated in-memory tests.
    const priorVersion=Number(sqlite.pragma('user_version',{simple:true}));
    if(priorVersion>0&&priorVersion<3&&path!==':memory:'){
      const backup=join(dirname(path),'pre-v3-'+randomUUID()+'.sqlite');
      sqlite.prepare('VACUUM INTO ?').run(backup);
    }
    sqlite.transaction(() => {
      const version = Number(sqlite.pragma('user_version', { simple: true }));
      if (version > 3) throw new Error('Database was created by a newer Bankara version');
      if (version === 0) {
        sqlite.exec(readFileSync(new URL('../migrations/001_foundation.sql', import.meta.url), 'utf8'));
        sqlite.pragma('user_version = 1');
      }
      if (version < 2) {
        sqlite.exec(readFileSync(new URL('../migrations/002_identity_wallet.sql', import.meta.url), 'utf8'));
        sqlite.pragma('user_version = 2');
      }
      if(version<3){
        sqlite.exec(readFileSync(new URL('../migrations/003_currency_sync.sql',import.meta.url),'utf8'));
        const errors=sqlite.pragma('foreign_key_check') as unknown[];
        if(errors.length)throw new Error('Migration foreign-key validation failed');
        sqlite.pragma('user_version = 3');
      }
    }).immediate();
    return { sqlite, db: drizzle(sqlite, { schema }) };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
export type Store = ReturnType<typeof openDb>;
