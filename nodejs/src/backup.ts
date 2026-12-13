import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { databasePath, openDb } from './db.js';

if (!existsSync(databasePath)) throw new Error('No existing database to back up');
const dir = fileURLToPath(new URL('../backups', import.meta.url));
mkdirSync(dir, { recursive: true });
const target = join(dir, `bankara-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}.sqlite`);
const store = openDb();
try {
  await store.sqlite.backup(target);
  console.log('Backup created:', target);
} finally { store.sqlite.close(); }
