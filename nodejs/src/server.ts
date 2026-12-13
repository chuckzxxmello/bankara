import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import { accountInput, entryInput } from './validation.js';
import { ledger, LedgerError } from './ledger.js';
import type { Store } from './db.js';

export function makeServer(store: Store, serveUi = false) {
  const app = Fastify({ logger: false, bodyLimit: 65536 });
  const service = ledger(store);
  const hosts = new Set(['127.0.0.1:5151','localhost:5151']);
  const origins = new Set([3000,4173,5151].flatMap(port => [`http://127.0.0.1:${port}`, `http://localhost:${port}`]));
  app.addHook('onRequest', async (req, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'no-referrer').header('X-Frame-Options', 'DENY');
    if (!hosts.has(req.headers.host ?? '')) return reply.code(403).send({ error: 'Invalid host' });
    if (req.url.startsWith('/api/')) {
      reply.header('Cache-Control', 'no-store');
      if (req.url === '/api/health' && req.method === 'GET') return;
      if (req.headers['x-bankara-local'] !== '1' || (req.headers.origin && !origins.has(req.headers.origin))) {
        return reply.code(403).send({ error: 'Local application requests only' });
      }
    }
  });
  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof ZodError || error instanceof LedgerError) return reply.code(400).send({ error: error.message });
    if (error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number' && error.statusCode >= 400 && error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'Invalid request' });
    return reply.code(500).send({ error: 'Financial operation failed; no success was recorded' });
  });
  app.get('/api/health', () => ({ status: 'ok', backend: 'nodejs' }));
  app.get('/api/accounts', () => service.listAccounts());
  app.post('/api/accounts', (req, reply) => reply.code(201).send(service.createAccount(accountInput.parse(req.body))));
  app.get('/api/journal', () => service.listEntries());
  app.post('/api/journal', (req, reply) => reply.code(201).send(service.createEntry(entryInput.parse(req.body))));
  app.get('/api/summary', () => service.summary());
  const dist = fileURLToPath(new URL('../../dist', import.meta.url));
  if (serveUi && existsSync(dist)) {
    app.register(fastifyStatic, { root: dist, index: 'index.html' });
  }
  app.addHook('onClose', async () => { store.sqlite.close(); });
  return app;
}
