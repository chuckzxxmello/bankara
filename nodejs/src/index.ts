import { openDb } from './db.js';
import { makeServer } from './server.js';

const app = makeServer(openDb(), process.argv.includes('--serve-ui'));
try {
  await app.listen({ host: '127.0.0.1', port: 5151 });
  console.log('Bankara local API: http://127.0.0.1:5151');
} catch {
  console.error('Could not start Bankara. Check port 5151 and the local database.');
  await app.close();
  process.exitCode = 1;
}
for (const signal of ['SIGINT','SIGTERM'] as const) process.once(signal, () => { void app.close(); });
