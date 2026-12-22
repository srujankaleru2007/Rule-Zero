import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const child=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:'3199'},stdio:'pipe'});
let logs=''; child.stderr.on('data',d=>logs+=d);
try {
  let ready=false;
  for(let i=0;i<150;i++) {
    if(child.exitCode!==null) break;
    try { const r=await fetch('http://127.0.0.1:3199/api/health'); if(r.ok){ready=true;break;} } catch {}
    await delay(200);
  }
  if(!ready) throw Error('Server did not start: '+logs);
  const a=await fetch('http://127.0.0.1:3199/api/session',{method:'POST'}).then(r=>r.json());
  const b=await fetch('http://127.0.0.1:3199/api/session',{method:'POST'}).then(r=>r.json());
  const realms=['MUSPELHEIM','NIFLHEIM','ALFHEIM','NIDAVELLIR','JOTUNHEIM','VANAHEIM','ASGARD','HELHEIM'];
  assert.ok(a.eventId && a.playerId!==b.playerId && realms.includes(a.dimension) && realms.includes(b.dimension));
  const early=await fetch('http://127.0.0.1:3199/api/session/'+a.playerId+'/advance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:a.eventId})}).then(r=>r.json());
  if(early.eventId!==a.eventId) throw Error('Early shift accepted');
  console.log('Director HTTP smoke passed: independent sessions, scheduled decisions, early shift deferred.');
} finally { child.kill(); }
