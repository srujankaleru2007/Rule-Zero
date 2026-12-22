import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const child=spawn(process.execPath,['--import','tsx','server/index.ts'],{
  env:{...process.env,PORT:'3198',AI_API_KEY:'',AI_PROVIDER:'',SHIFT_MIN_SECONDS:'15',SHIFT_MAX_SECONDS:'18'},stdio:'pipe'
});
let logs=''; child.stderr.on('data',d=>logs+=d);
const base='http://127.0.0.1:3198/api/rivalry/';
async function post(path,body={}) {
  const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok) throw Error('Request failed '+r.status);
  return r.json();
}
try {
  let ready=false;
  for(let i=0;i<150;i++) {
    if(child.exitCode!==null) break;
    try { if((await fetch('http://127.0.0.1:3198/api/health')).ok){ready=true;break;} } catch {}
    await delay(200);
  }
  assert.ok(ready,logs);
  const a=await post('create',{name:'Alpha'});
  assert.equal(a.room.status,'waiting');
  const b=await post(a.code+'/join',{name:'Beta'});
  assert.equal(b.room.status,'running');
  assert.notEqual(b.playerId,a.playerId);
  assert.notEqual(b.room.players[0].eventId,b.room.players[1].eventId);
  let room=b.room, collected=false, extracted=false, shifted=false, maxCharge=0;
  const initialRealm=room.players.find(p=>p.id===a.playerId).dimension;
  const until=Date.now()+55000;
  while(Date.now()<until && !extracted) {
    const p=room.players.find(p=>p.id===a.playerId);
    const target=collected ? {x:-12,z:-8} : {x:3,z:13};
    const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
    const input={x:dist>1 ? dx/dist : 0,z:dist>1 ? dz/dist : 0,run:true,extracting:collected && shifted && dist<2};
    room=await post(a.code+'/update',{token:a.token,input});
    await post(a.code+'/update',{token:b.token,input:{x:0,z:0,run:false,extracting:false}});
    const next=room.players.find(p=>p.id===a.playerId);
    maxCharge=Math.max(maxCharge,next.extractionProgress);
    collected=next.energy>0; extracted=next.outcome==='extracted';
    shifted ||= next.dimension!==initialRealm;
    await delay(100);
  }
  assert.ok(collected,'collection'); assert.ok(shifted,'independent scheduled shift');
  assert.ok(extracted,'extraction (max charge '+maxCharge+'): '+JSON.stringify(room.players.find(p=>p.id===a.playerId)));
  await post(a.code+'/leave',{token:b.token});
  await delay(100);
  room=await post(a.code+'/update',{token:a.token});
  assert.equal(room.status,'ended');
  assert.ok(room.players.find(p=>p.id===a.playerId).extractedEnergy>0);
  const standing=await post('create',{name:'Survivor',mode:'last-standing'});
  const second=await post(standing.code+'/join',{name:'Other'});
  assert.equal(second.room.mode,'last-standing');
  assert.equal(second.room.pressure,0);
  await post(standing.code+'/leave',{token:second.token});
  await delay(100);
  const final=await post(standing.code+'/update',{token:standing.token});
  assert.equal(final.status,'ended');
  assert.equal(final.players.find(p=>p.id===standing.playerId).outcome,'winner');
  console.log('Rivalry smoke passed: room, independent shifts, collection, extraction and final standings.');
} finally {child.kill();}
