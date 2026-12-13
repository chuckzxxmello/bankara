'use strict';
// Bankara local synthetic fixture launcher. No Git operations; no production DB writes.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { randomUUID } = require('node:crypto');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const backend = path.join(root, 'nodejs');
const reqFiles = ['package.json', 'vite.config.ts', 'nodejs/package.json', 'nodejs/src/db.ts', 'nodejs/src/server.ts', 'nodejs/migrations/002_identity_wallet.sql','nodejs/migrations/003_currency_sync.sql'];
const testEmail = (process.env.BANKARA_TEST_EMAIL || '').trim().toLowerCase();
const testPassword = process.env.BANKARA_TEST_PASSWORD || '';
delete process.env.BANKARA_TEST_PASSWORD;
delete process.env.BANKARA_TEST_EMAIL;
const children = new Set();
const baseUrl = 'http://127.0.0.1:3000';
const codes = ['PHP','USD','GBP','CHF','EUR','JPY'];
const expectedAccounts = 9, expectedEntries = 228;
const testEnv = {...process.env, VITE_BANKARA_SAMPLE_DATA:'1'};
delete testEnv.BANKARA_GOOGLE_KEY_FILE; delete testEnv.BANKARA_GOOGLE_SHEET_ID;
let stopping = false;
let readinessTimer;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  clearTimeout(readinessTimer);
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

async function portFree(port) {
  await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', () => reject(new Error(`Port ${port} is unavailable. Stop the running Bankara application (Ctrl+C) before starting test mode.`)));
    s.listen(port, '127.0.0.1', () => s.close(resolve));
  });
}

function launch(args, cwd, onOutput, env = process.env) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['inherit', 'pipe', 'inherit'], windowsHide: false });
  children.add(child);
  child.stdout.on('data', chunk => { process.stdout.write(chunk); if (onOutput) onOutput(chunk.toString()); });
  child.once('error', err => { console.error(err.message); stop(1); });
  child.once('exit', (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`A test-mode process exited (${code ?? signal}). Stopping the other process.`);
      stop(code || 1);
    }
  });
  return child;
}

// Verify the actual HTTP path the React browser uses, not only Fastify injection.
async function verifyBrowserApi() {
  const deadline = Date.now() + 30000;
  let lastError = 'Vite not ready';
  let ready = false;
  while (!stopping && Date.now() < deadline) {
    try {
      const res = await fetch(baseUrl + '/api/health', { signal: AbortSignal.timeout(2000), cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.backend !== 'nodejs' || data.status !== 'ok') throw new Error('Unexpected health response');
      ready = true;
      break;
    } catch (e) { lastError = e.message; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (stopping) return;
  if (!ready) throw new Error('Vite -> API health check failed: ' + lastError);
  const headers = { 'x-bankara-local': '1', origin: baseUrl };
  let cookie = '';
  async function request(url, body) {
    const res = await fetch(baseUrl + url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...headers, ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(10000), cache: 'no-store',
    });
    if (!res.ok) throw new Error(url + ' returned HTTP ' + res.status);
    if (!res.headers.get('content-type')?.includes('application/json')) throw new Error(url + ' returned non-JSON (check Vite proxy configuration)');
    return { res, data: await res.json() };
  }
  try {
    const login = await request('/api/auth/login', { email: testEmail, password: testPassword });
    cookie = (login.res.headers.get('set-cookie') || '').split(';')[0];
    if (!cookie || login.data.status !== 'success') throw new Error('Login did not issue an authenticated session');
    const profile = (await request('/api/auth/profile')).data;
    if (profile.email !== testEmail || !profile.is_owner) throw new Error('Browser proxy is not connected to the test owner');
    const accounts = (await request('/api/accounts')).data;
    const journal = (await request('/api/journal')).data;
    const summary = (await request('/api/summary')).data;
    if (!Array.isArray(accounts) || accounts.length !== expectedAccounts || !Array.isArray(journal) || journal.length !== expectedEntries) throw new Error('Unexpected account/journal counts through Vite');
    if (!Array.isArray(summary)) throw Error('Missing financial summary');
    const to = new Date();
    const date = [to.getFullYear(),String(to.getMonth()+1).padStart(2,'0'),String(to.getDate()).padStart(2,'0')].join('-');
    for (const currency of codes) {
      const row = summary.find(r => r.currency === currency);
      if (!row) throw Error('Missing summary for '+currency);
      const entries=journal.filter(r=>r.currency===currency);
      const own=accounts.filter(r=>r.currency===currency);
      const income=entries.filter(r=>r.kind==='income').reduce((n,r)=>n+BigInt(r.amountMinor),0n);
      const expense=entries.filter(r=>r.kind==='expense').reduce((n,r)=>n+BigInt(r.amountMinor),0n);
      const opening=own.reduce((n,r)=>n+BigInt(r.openingMinor),0n);
      if(income<=0n||expense<=0n||BigInt(row.incomeMinor)!==income||BigInt(row.expenseMinor)!==expense||BigInt(row.netFlowMinor)!==income-expense||BigInt(row.balanceMinor)!==opening+income-expense)throw Error('Summary mismatch for '+currency);
      const report=(await request('/api/reports/cash-flow?'+new URLSearchParams({currency,to:date}))).data;
      if(report.currency!==currency||!Array.isArray(report.months)||report.months.length!==12||report.months.some(m=>BigInt(m.incomeMinor)<=0n||BigInt(m.expenseMinor)<=0n||BigInt(m.netMinor)!==BigInt(m.incomeMinor)-BigInt(m.expenseMinor))||report.months.reduce((n,m)=>n+BigInt(m.incomeMinor),0n)!==income||report.months.reduce((n,m)=>n+BigInt(m.expenseMinor),0n)!==expense)throw Error('Cash-flow history mismatch for '+currency);
      const fx=(await request('/api/currency/convert',{base:currency,quote:currency,amountMinor:'12345',refresh:false})).data;
      if(fx.convertedMinor!=='12345')throw Error('Same-currency converter mismatch for '+currency);
      console.log(currency+': accounts, journal totals, 12 monthly chart points and same-currency conversion verified.');
    }
    // Verify the backend allocation preview on actual sample journal records.
    const sampleCategories=[['Cash reserves',2000],['Emergency savings',2000],['General savings',2000],['Long-term savings',0],['Investment capital',3000],['Foreign currency holdings',1000]].map(([name,basisPoints])=>({name,basisPoints}));
    const allocation=(await request('/api/allocation/preview',{currency:'PHP',from:date.slice(0,7)+'-01',to:date,additionalDeductionsMinor:'0',outstandingMinor:'0',reservesMinor:'0',categories:sampleCategories})).data;
    if(allocation.status!=='preview'||!Array.isArray(allocation.categories)||allocation.categories.reduce((n,c)=>n+BigInt(c.proposedMinor),0n)!==BigInt(allocation.previewBaseMinor)||allocation.categories.reduce((n,c)=>n+c.basisPoints,0)!==10000)throw Error('Sample allocation preview verification failed');
    console.log('BANKARA_SAMPLE_ALLOCATION_VERIFIED');
    console.log('LIVE PROXY CHECK: login OK, owner OK, accounts='+accounts.length+', journal='+journal.length+', six currencies verified.');
    const dashboard = await fetch(baseUrl + '/dashboard', { signal: AbortSignal.timeout(10000) });
    if (!dashboard.ok || !((await dashboard.text()).includes('id="root"') || dashboard.headers.get('content-type')?.includes('text/html'))) throw new Error('Dashboard HTML not served by Vite');
    console.log('BANKARA_BROWSER_API_VERIFIED');
    console.log('Open a fresh private window at ' + baseUrl + '/login (not localhost). All six currencies have sample activity. The allocation strip uses a synthetic sample target.');
  } finally {
    if (cookie) {
      try { await request('/api/auth/logout', {}); } catch { console.warn('Diagnostic session logout could not be confirmed; it is isolated to this fixture.'); }
    }
  }
}

async function main() {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail) || testEmail.length > 254 || testPassword.length < 8 || testPassword.length > 256 || !/[A-Z]/.test(testPassword) || !/[^a-zA-Z0-9]/.test(testPassword)) throw new Error("Supply BANKARA_TEST_EMAIL and a valid BANKARA_TEST_PASSWORD using the Git Bash command. Password must contain 8+ characters, an uppercase letter and a special character.");
  for (const f of reqFiles) if (!fs.existsSync(path.join(root, f))) throw new Error(`Missing ${f}. Run from C:/projects/bankara-audit after applying the Node.js backend migration.`);
  const appRequire = createRequire(path.join(root, 'package.json'));
  const backendRequire = createRequire(path.join(backend, 'package.json'));
  let vite;
  try {
    backendRequire.resolve('tsx');
    backendRequire.resolve('better-sqlite3');
    vite = path.join(path.dirname(appRequire.resolve('vite/package.json')), 'bin', 'vite.js');
    if (!fs.existsSync(vite)) throw new Error('Vite CLI not found');
  } catch (e) { throw new Error(`Install project dependencies with pnpm install first. (${e.message})`); }
  await portFree(3000);
  await portFree(5151);
  const data = path.join(backend, 'data');
  fs.mkdirSync(data, { recursive: true });
  const dir = path.join(data, 'test-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8));
  fs.mkdirSync(dir);
  const launcher = path.join(dir, 'launch.ts');
  fs.writeFileSync(launcher, worker, { flag: 'wx' });
  console.log('\nBANKARA — ISOLATED SYNTHETIC TEST MODE');
  console.log('Fixture directory: ' + dir);
  console.log('Your normal bankara.sqlite is not opened or modified.\n');
  let output = '', started = false;
  readinessTimer = setTimeout(() => { console.error('Test API did not become ready. Check the error above.'); stop(1); }, 90000);
  launch(['--import', 'tsx', launcher], backend, chunk => {
    if (started || stopping) return;
    output = (output + chunk).slice(-4096);
    if (output.includes('BANKARA_TEST_READY')) {
      started = true;
      clearTimeout(readinessTimer);
      launch([vite, '--config', 'vite.config.ts', '--host', '127.0.0.1', '--port', '3000', '--strictPort'], root, undefined, testEnv);
      console.log('\nOpen http://127.0.0.1:3000/login in a private browser window.');
      console.log('Test login: ' + testEmail + ' (use the password you entered).');
      console.log('Ctrl+C stops test mode. Run the normal run.bat afterward for your real database.\n');
      void verifyBrowserApi().catch(err => { console.error('BANKARA_BROWSER_API_FAILED: ' + err.message); stop(1); });
    }
  }, { ...testEnv, BANKARA_TEST_EMAIL: testEmail, BANKARA_TEST_PASSWORD: testPassword });
}

const worker = String.raw`import { fileURLToPath } from 'node:url';
import { openDb } from '../../src/db.js';
import { makeServer } from '../../src/server.js';

const fixture = fileURLToPath(new URL('./bankara-test.sqlite', import.meta.url));
const store = openDb(fixture);
const app = makeServer(store);
const headers = { host:'127.0.0.1:5151', origin:'http://127.0.0.1:3000', 'x-bankara-local':'1', cookie:'' };
const email=process.env.BANKARA_TEST_EMAIL!, password=process.env.BANKARA_TEST_PASSWORD!;
delete process.env.BANKARA_TEST_EMAIL;
delete process.env.BANKARA_TEST_PASSWORD;
async function call(method:'GET'|'POST',url:string,payload?:object) {
  const res = await app.inject({method,url,headers,...(payload===undefined?{}:{payload})});
  if(res.statusCode<200||res.statusCode>=300) throw new Error(method+' '+url+' failed ('+res.statusCode+'): '+res.body);
  return res;
}
const dateString=(y:number,m:number,d:number)=>[y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
const now=new Date();
const amounts={income:0n,expense:0n,opening:0n};
let entries=0;
const accounts:Record<string,string>={};
async function account(key:string,name:string,kind:string,currency:string,openingMinor:number) {
  const res=await call('POST','/api/accounts',{name,institution:key==='cash'?'':key==='wallet'?'Digital wallet':'Sample institution',kind,currency,openingMinor});
  accounts[key]=res.json().id;
  if(currency==='PHP') amounts.opening+=BigInt(openingMinor);
}
async function entry(kind:string,currency:string,amountMinor:number,source:string|null,destination:string|null,category:string,description:string,occurredOn:string,ref:string) {
  await call('POST','/api/journal',{kind,currency,amountMinor,sourceId:source?accounts[source]:null,destinationId:destination?accounts[destination]:null,category,description,occurredOn,reference:ref});
  entries++;
  if(currency==='PHP'&&kind==='income')amounts.income+=BigInt(amountMinor);
  if(currency==='PHP'&&kind==='expense')amounts.expense+=BigInt(amountMinor);
}
try {
  // Capture the synthetic verification token locally instead of printing it.
  let verificationToken = '';
  const oldLog = console.log;
  try {
    console.log = (...args: unknown[]) => {
      const text = args.map(String).join(' ');
      const match = /\/verify-email\?token=([a-f0-9]{64})/.exec(text);
      if (match) verificationToken = match[1];
      else oldLog(...args);
    };
    await call('POST','/api/auth/register',{email,password});
  } finally { console.log = oldLog; }
  if (verificationToken) await call('POST','/api/auth/verify-email',{token:verificationToken});
  const login=await call('POST','/api/auth/login',{email,password});
  headers.cookie=String(login.headers['set-cookie']).split(';')[0];
  if(!(await call('GET','/api/auth/profile')).json().is_owner)throw new Error('Fixture owner setup failed');
  await account('bank','Main bank','bank','PHP',1500000);
  await account('cash','Cash on hand','cash','PHP',200000);
  await account('wallet','Digital wallet','wallet','PHP',500000);
  await account('savings','Savings account','savings','PHP',800000);
  const foreign=['USD','GBP','CHF','EUR','JPY'];
  for(const c of foreign)await account(c.toLowerCase(),c+' account','bank',c,c==='JPY'?100000:25000);
  for(let i=0;i<12;i++){
    const month=new Date(now.getFullYear(),now.getMonth()-11+i,1);
    const y=month.getFullYear(),m=month.getMonth();
    const maxDay=i===11?now.getDate():new Date(y,m+1,0).getDate();
    const on=(day:number)=>dateString(y,m,Math.min(day,maxDay));
    const tag=String(i+1).padStart(2,'0');
    // All amounts are synthetic integer minor units. Vary inflows and outflows to exercise the chart.
    await entry('income','PHP',3800000+i*85000+(i%3)*175000,null,'bank','Salary','Monthly salary',on(1),tag+'-01');
    await entry('income','PHP',150000+(i%4)*75000,null,'bank','Other income','Additional income',on(3),tag+'-02');
    await entry('expense','PHP',850000,'bank',null,'Housing','Rent',on(4),tag+'-03');
    await entry('expense','PHP',240000+(i%4)*30000,'bank',null,'Utilities','Utilities and internet',on(5),tag+'-04');
    await entry('transfer','PHP',600000,'bank','wallet','Internal transfer','Move to digital wallet',on(5),tag+'-05');
    await entry('expense','PHP',410000+(i%3)*45000,'wallet',null,'Groceries','Groceries and essentials',on(7),tag+'-06');
    await entry('expense','PHP',120000+(i%5)*15000,'wallet',null,'Transport','Transport expenses',on(9),tag+'-07');
    await entry('expense','PHP',180000+(i%4)*35000,'bank',null,'Personal','Personal expenses',on(10),tag+'-08');
    await entry('transfer','PHP',500000+(i%3)*100000,'bank','savings','Internal transfer','Move to savings',on(11),tag+'-09');
    for(const c of foreign){const key=c.toLowerCase(),factor=c==='JPY'?100:1;
      await entry('income',c,(45000+i*1700+(i%3)*2200)*factor,null,key,'Other income','Monthly deposit',on(6),tag+'-'+c+'-01');
      await entry('expense',c,(12000+(i%4)*1500)*factor,key,null,'Personal','Monthly expenses',on(8),tag+'-'+c+'-02');
    }
  }
  if(entries!==228||Object.keys(accounts).length!==9)throw new Error('Unexpected fixture counts');
  const summary=(await call('GET','/api/summary')).json();
  const php=summary.find((row:{currency:string})=>row.currency==='PHP');
  if(!php||php.incomeMinor!==amounts.income.toString()||php.expenseMinor!==amounts.expense.toString()||php.netFlowMinor!==(amounts.income-amounts.expense).toString()||php.balanceMinor!==(amounts.opening+amounts.income-amounts.expense).toString())throw new Error('Synthetic balance verification failed');
  const journal=(await call('GET','/api/journal')).json();
  if(!Array.isArray(journal)||journal.length!==entries)throw new Error('Synthetic journal count verification failed');
  const audit=store.sqlite.prepare('SELECT count(*) AS n FROM audit_events').get() as {n:number};
  if(audit.n!==entries+Object.keys(accounts).length)throw new Error('Synthetic audit count verification failed');
  const integrity=store.sqlite.pragma('integrity_check') as {integrity_check:string}[];
  if(integrity.length!==1||integrity[0].integrity_check!=='ok'||(store.sqlite.pragma('foreign_key_check') as unknown[]).length)throw new Error('Fixture integrity check failed');
  await call('POST','/api/auth/logout');
  // The local owner may log in through the normal React screens now.
  await app.listen({host:'127.0.0.1',port:5151});
  console.log('Seeded '+Object.keys(accounts).length+' accounts, '+entries+' journal entries and '+audit.n+' audit records. PHP totals and journal/audit counts verified.');
  console.log('Test SQLite: '+fixture);
  console.log('BANKARA_TEST_READY');
  let closing=false;
  for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,()=>{if(!closing){closing=true;void app.close();}});
}catch(error){console.error('Test mode failed:',error);await app.close();process.exitCode=1;}
`;

main().catch(err => { console.error(err.message); stop(1); });
