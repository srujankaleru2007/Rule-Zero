import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

const probe=createServer();
await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const child=spawn(process.execPath,['dist-server/index.js'],{
  env:{...process.env,PORT:String(port),AI_PROVIDER:'',AI_API_KEY:''},stdio:'pipe'
});
let errors='';child.stderr.on('data',chunk=>errors+=chunk);
try {
  const base='http://127.0.0.1:'+port;
  let ready=false;
  for(let i=0;i<100;i++) {
    if(child.exitCode!==null) break;
    try {if((await fetch(base+'/api/health')).ok) {ready=true;break;}} catch {}
    await delay(100);
  }
  assert.ok(ready,'Production server did not start: '+errors);
  const page=await fetch(base+'/');assert.equal(page.status,200);
  const html=await page.text();assert.match(html,/assets\/index-.*\.js/);
  const asset=html.match(/\/assets\/index-[^"']+\.js/)?.[0];
  assert.ok(asset);assert.equal((await fetch(base+asset)).status,200);
  const session=await fetch(base+'/api/session',{method:'POST'});
  assert.equal(session.status,200);
  const data=await session.json();assert.ok(data.playerId && data.eventId && data.dimension);
  console.log('Production smoke passed: client, assets, health and session.');
} finally {child.kill();}
