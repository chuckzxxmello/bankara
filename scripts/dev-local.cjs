'use strict';
// Start the local API first; only start Vite after it responds to health checks.
const {spawn}=require('node:child_process');
const {createRequire}=require('node:module');
const {resolve,join,dirname}=require('node:path');
const net=require('node:net');
const root=resolve(__dirname,'..'),backend=join(root,'nodejs');
const children=new Set();let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;process.exitCode=code;for(const p of children)if(p.exitCode===null&&p.signalCode===null)p.kill('SIGTERM');}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
function free(port){return new Promise((ok,fail)=>{const s=net.createServer();s.once('error',()=>fail(Error('Port '+port+' is already in use. Stop Bankara or sample mode first.')));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
function start(args,cwd,env){const p=spawn(process.execPath,args,{cwd,env,stdio:'inherit'});children.add(p);p.once('error',e=>{console.error(e.message);stop(1);});p.once('exit',(code)=>{children.delete(p);if(!stopping)stop(code||1);});return p;}
async function main(){
  const req=createRequire(join(root,'package.json'));
  const vite=join(dirname(req.resolve('vite/package.json')),'bin','vite.js');
  createRequire(join(backend,'package.json')).resolve('tsx');
  await free(5151);await free(3000);if(stopping)return;
  const env={...process.env};delete env.VITE_BANKARA_SAMPLE_DATA;delete env.BANKARA_TEST_EMAIL;delete env.BANKARA_TEST_PASSWORD;
  start(['--import','tsx','src/index.ts'],backend,env);
  const end=Date.now()+90000;
  while(!stopping&&Date.now()<end){
    try{const r=await fetch('http://127.0.0.1:5151/api/health',{signal:AbortSignal.timeout(1500),cache:'no-store'});if(r.ok){const j=await r.json();if(j.status==='ok'&&j.backend==='nodejs'){console.log('API ready. Starting Bankara frontend.');start([vite,'--config','vite.config.ts','--host','127.0.0.1','--port','3000','--strictPort'],root,env);return;}}}catch{/* API is still starting. */}
    await new Promise(r=>setTimeout(r,400));
  }
  if(!stopping)throw Error('Local API did not become ready. Check backend startup errors.');
}
main().catch(e=>{console.error(e.message);stop(1);});
