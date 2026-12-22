import { Router } from 'express';
import { randomInt, randomUUID } from 'node:crypto';
import { decide, fallback } from './director.js';
import { bounds, dimensions, shiftDimensions, type Context, type Decision, type Dimension } from '../shared/contracts.js';
import { spawnRealm, spawnPosition } from '../shared/spawn.js';
import { PHYSICS_STEP, realmPhysics, stepTemperature, temperatureDamage, stepStamina, surfaceTraction, destinationPlacement, lavaDamage } from '../shared/realmPhysics.js';
import { createEcosystem, advanceEcosystem, creatureDamage, harvestPlant, type Ecosystem } from '../shared/ecosystem.js';
import { realmLife } from '../shared/realmLife.js';
import { realmFeatures, featureDamage, featureWind, type RealmFeature } from '../shared/realmEvents.js';
import { platformAt, onPlatform } from '../shared/platforms.js';
import { weatherAt, rockfallDamage, fireDamage } from '../shared/environment.js';
import { terrainSurfaceHeight } from '../shared/terrain.js';
import { blocksGround, inWater, solidLayout, type Solid } from '../shared/geography.js';
import { advanceExtraction, idleExtraction, extractionRules, type ExtractionState } from '../shared/solo.js';
import { energyLocations, rivalryRules, standingRules, exposureRate, inShelter, worldHazards, worldLandmarks, type MatchMode, type RivalInput, type RivalRoomView } from '../shared/rivalry.js';

type Player = {
  context:Context; name:string; token:string; x:number; z:number; vx:number; vz:number;
  y:number; vy:number;
  health:number; temperature:number; collected:Set<number>; discoveries:Set<number>; extraction:ExtractionState;
  outcome:'active'|'extracted'|'defeated'|'forfeit'|'timeout'|'winner'|'draw'; extractedEnergy:number;
  input:RivalInput; lastInput:number; pending:Decision; eventId:string; scheduledAt:number;
  source:string; graceUntil:number; generation:number;
  modifiers:Decision['modifiers'];
  globalEvent:Decision['globalEvent'];
  stamina:number; ecosystems:Partial<Record<Dimension,Ecosystem>>; gatherHeld:boolean; gatherNotice:string; noticeUntil:number;
};
type Room={code:string;seed:number;mode:MatchMode;status:'waiting'|'running'|'ended';startedAt:number;endsAt:number;players:Player[];lastTick:number;createdAt:number;solids:Record<Dimension,Solid[]>;features:Record<Dimension,RealmFeature[]>};
const rooms=new Map<string,Room>();
const blankInput=():RivalInput=>({x:0,z:0,run:false,extracting:false});
function ecosystemFor(p:Player) {
  const d=p.context.currentDimension;
  return p.ecosystems[d] ??= createEcosystem(p.context.seed,d);
}

function makePlayer(name:string,seed:number,mode:MatchMode):Player {
  const context:Context={playerId:randomUUID(),currentDimension:spawnRealm(randomInt(shiftDimensions.length)),seed,energy:0,survivalSeconds:0,shifts:0,mode};
  const spawn=spawnPosition(context.currentDimension,seed);
  const pending=fallback(context);
  return {context,name,token:randomUUID(),x:spawn.x,z:spawn.z,y:spawn.y,vy:0,vx:0,vz:0,health:100,collected:new Set(),discoveries:new Set(),
    temperature:37,stamina:100,ecosystems:{},gatherHeld:false,gatherNotice:'',noticeUntil:0,
    extraction:{...idleExtraction},outcome:'active',extractedEnergy:0,input:blankInput(),lastInput:Date.now(),
    pending,eventId:randomUUID(),scheduledAt:0,source:'fallback',graceUntil:0,generation:0,
    modifiers:{gravity:1,friction:.85,hazardIntensity:.75},globalEvent:'NONE'};
}
function schedule(r:Room,p:Player,now:number) {
  const timeFor=(seconds:number)=>{
    const other=r.players.find(q=>q!==p && q.outcome==='active');
    if(other && Math.abs(now+seconds*1000-other.scheduledAt)<1000) {
      if(seconds+1<=bounds.maxDelay) return now+(seconds+1)*1000;
      if(seconds-1>=bounds.minDelay) return now+(seconds-1)*1000;
    }
    return now+seconds*1000;
  };
  p.pending=fallback(p.context); p.source='fallback'; p.eventId=randomUUID();
  p.scheduledAt=timeFor(p.pending.shiftDelaySeconds);
  const generation=++p.generation;
  void decide({...p.context}).then(r=>{
    if(p.generation!==generation || p.outcome!=='active' || Date.now()>=p.scheduledAt) return;
    p.pending=r.decision; p.source=r.source;
    p.scheduledAt=timeFor(r.decision.shiftDelaySeconds);
  });
}
function view(r:Room):RivalRoomView {
  const elapsed=r.startedAt ? ((r.status==='ended' ? r.endsAt : Date.now())-r.startedAt)/1000 : 0;
  return {code:r.code,seed:r.seed,mode:r.mode,pressure:r.mode==='last-standing' ? exposureRate(elapsed) : 0,
    status:r.status,startedAt:r.startedAt,endsAt:r.endsAt,serverNow:Date.now(),
    players:r.players.map(p=>({id:p.context.playerId,name:p.name,x:p.x,y:p.y,z:p.z,dimension:p.context.currentDimension,
      health:p.health,stamina:p.stamina,temperature:p.temperature,gatherNotice:Date.now()<p.noticeUntil ? p.gatherNotice : '',
      depletedPlants:(p.ecosystems[p.context.currentDimension]?.plants ?? []).flatMap((plant,index)=>plant.readyAt>p.context.survivalSeconds ? [{index,readyAt:plant.readyAt}] : []),
      energy:p.collected.size,extractedEnergy:p.extractedEnergy,collected:[...p.collected],
      discoveries:[...p.discoveries],extractionProgress:p.extraction.progress,extractionStatus:p.extraction.status,
      outcome:p.outcome,eventId:p.eventId,scheduledAt:p.scheduledAt,decision:p.pending,modifiers:p.modifiers,
      globalEvent:p.globalEvent,source:p.source}))};
}
function start(r:Room,now:number) {
  r.status='running'; r.startedAt=now;
  r.endsAt=now+(r.mode==='last-standing' ? standingRules.durationSeconds : rivalryRules.durationSeconds)*1000; r.lastTick=now;
  for(const p of r.players) { p.lastInput=now; schedule(r,p,now); }
}
function move(p:Player,dt:number,input:RivalInput,r:Room,time:number) {
  const d=p.context.currentDimension, before=platformAt(d,time,r.seed), after=platformAt(d,time+dt,r.seed);
  if(before && after && onPlatform(before,p.x,p.z,p.y)) {p.x+=after.x-before.x;p.y+=after.y-before.y;}
  const length=Math.hypot(input.x,input.z);
  const x=length>1 ? input.x/length : input.x, z=length>1 ? input.z/length : input.z;
  const speed=(input.run && p.stamina>5 ? 8 : 5)*(inWater(p.x,p.z,p.context.currentDimension,r.seed) ? .55 : 1);
  const profile=realmPhysics[p.context.currentDimension];
  const traction=p.modifiers.friction*profile.traction*surfaceTraction(p.context.currentDimension,p.x,p.z,r.seed);
  const blend=1-Math.exp(-traction*dt);
  const weather=weatherAt(p.context.currentDimension,p.context.survivalSeconds,p.context.seed);
  p.vx+=(x*speed-p.vx)*blend+(profile.windX*(1+weather.wind)+featureWind(r.features[p.context.currentDimension],p.context.survivalSeconds,p.x,p.z))*dt; p.vz+=(z*speed-p.vz)*blend+profile.windZ*(1+weather.wind)*dt;
  const nx=Math.max(-105,Math.min(105,p.x+p.vx*dt)), nz=Math.max(-105,Math.min(105,p.z+p.vz*dt));
  const blocked=(xx:number,zz:number)=>r.solids[p.context.currentDimension].some(s=>blocksGround(xx,zz,s));
  if(!blocked(nx,p.z)) p.x=nx;
  if(!blocked(p.x,nz)) p.z=nz;
  let floor=terrainSurfaceHeight(p.x,p.z,d,r.seed)+.08;
  if(after && Math.abs(p.x-after.x)<after.halfX+.2 && Math.abs(p.z-after.z)<after.halfZ+.2 && p.y>=after.y+after.halfY-.35)
    floor=Math.max(floor,after.y+after.halfY+.03);
  if(input.jump && p.y<=floor+.12 && p.vy<=0) p.vy=7;
  p.vy-=18*p.modifiers.gravity*realmPhysics[d].gravity*dt;
  p.y=Math.max(floor,p.y+p.vy*dt);
  if(p.y<=floor+.001 && p.vy<0) p.vy=0;
}
export function tickRooms(now=Date.now()) {
  for(const [code,r] of rooms) {
    if(r.status==='waiting' && now-r.createdAt>300000) { rooms.delete(code); continue; }
    if(r.status==='ended') { if(now-r.endsAt>300000) rooms.delete(code); continue; }
    if(r.status!=='running') continue;
    const dt=Math.max(0,Math.min(.1,(Math.min(now,r.endsAt)-r.lastTick)/1000));
    r.lastTick=now;
    const locations=energyLocations(r.seed).slice(0,r.mode==='last-standing' ? standingRules.resourceCount : undefined);
    for(const p of r.players) {
      if(p.outcome!=='active') continue;
      if(now-p.lastInput>rivalryRules.reconnectGraceMs) { p.outcome='forfeit'; continue; }
      if(now>=r.endsAt) { if(r.mode==='rivalry') p.outcome='timeout'; continue; }
      if(now>=p.scheduledAt) {
        const dest=destinationPlacement(p.x,p.y,p.z,p.context.currentDimension,p.pending.nextDimension,r.seed);
        p.context.currentDimension=p.pending.nextDimension; p.modifiers=p.pending.modifiers;
        p.x=dest.x;p.y=dest.y;p.z=dest.z;p.vy=0;
        p.globalEvent=p.pending.globalEvent; p.context.shifts++;
        p.graceUntil=now+3500; p.extraction={...idleExtraction}; schedule(r,p,now);
      }
      const input=now-p.lastInput>rivalryRules.inputTimeoutMs ? blankInput() : p.input;
      // Subdivide movement so a slow server tick cannot tunnel through solids.
      for(let remaining=dt;remaining>1e-8;) {
        const step=Math.min(PHYSICS_STEP,remaining);
        move(p,step,input,r,(now-r.startedAt)/1000-remaining); remaining-=step;
      }
      const oldHealth=p.health;
      const elapsed=(now-r.startedAt)/1000;
      p.stamina=stepStamina(p.stamina,input.run && Math.hypot(input.x,input.z)>.1,inWater(p.x,p.z,p.context.currentDimension,r.seed),dt);
      if(p.context.currentDimension!=='MIDGARD') {
        const eco=ecosystemFor(p);
        advanceEcosystem(eco,elapsed,p);
        if(input.gather && !p.gatherHeld) {
          const gathered=harvestPlant(eco,p.x,p.z,elapsed);
          if(gathered) {p.health=Math.min(100,p.health+12);p.stamina=Math.min(100,p.stamina+25);}
          p.gatherNotice=gathered ? realmLife[p.context.currentDimension].plant+' gathered · health and stamina restored' : 'No ripe plants nearby';
          p.noticeUntil=now+2200;
        }
      }
      p.gatherHeld=!!input.gather;
      p.temperature=stepTemperature(p.temperature,p.x,p.z,p.context.currentDimension,dt,r.seed);
      if(now>p.graceUntil) p.health=Math.max(0,p.health-temperatureDamage(p.temperature,dt));
      if(now>p.graceUntil) p.health=Math.max(0,p.health-rockfallDamage(p.context.currentDimension,(now-r.startedAt)/1000,r.seed,p.x,p.y,p.z,dt));
      if(now>p.graceUntil) p.health=Math.max(0,p.health-fireDamage(p.context.currentDimension,(now-r.startedAt)/1000,r.seed,p.x,p.z,dt));
      if(now>p.graceUntil) p.health=Math.max(0,p.health-featureDamage(r.features[p.context.currentDimension],elapsed,p.x,p.z,dt));
      if(now>p.graceUntil && p.context.currentDimension!=='MIDGARD') p.health=Math.max(0,p.health-creatureDamage(ecosystemFor(p),p.x,p.z,dt));
      if(now>p.graceUntil) p.health=Math.max(0,p.health-lavaDamage(p.context.currentDimension,p.x,p.z,r.seed,dt)*p.modifiers.hazardIntensity);
      if(now>p.graceUntil && worldHazards.some(h=>Math.hypot(p.x-h.x,p.z-h.z)<h.r*.85))
        p.health=Math.max(0,p.health-dt*(p.context.currentDimension==='MUSPELHEIM' ? 12 : 8)*p.modifiers.hazardIntensity);
      if(r.mode==='last-standing' && now>p.graceUntil && !inShelter(p.x,p.z,(now-r.startedAt)/1000))
        p.health=Math.max(0,p.health-dt*exposureRate((now-r.startedAt)/1000));
      for(const g of locations) if(p.health>0 && !p.collected.has(g.index) && Math.hypot(p.x-g.x,p.z-g.z)<1.65) {
        p.collected.add(g.index);
        if(r.mode==='last-standing') p.health=Math.min(100,p.health+standingRules.heal);
      }
      worldLandmarks.forEach((l,i)=>{if(Math.hypot(p.x-l.x,p.z-l.z)<10)p.discoveries.add(i);});
      p.context.energy=p.collected.size; p.context.survivalSeconds=(now-r.startedAt)/1000;
      if(r.mode==='rivalry') p.extraction=advanceExtraction(p.extraction,{dt,held:input.extracting,energy:p.collected.size,
        inRange:Math.hypot(p.x-extractionRules.x,p.z-extractionRules.z)<=extractionRules.radius,
        damaged:p.health<oldHealth,shifted:now<p.graceUntil});
      if(p.health<=0) p.outcome='defeated';
      else if(r.mode==='rivalry' && p.extraction.status==='complete') { p.outcome='extracted'; p.extractedEnergy=p.collected.size; }
    }
    if(r.mode==='last-standing') {
      const alive=r.players.filter(p=>p.outcome==='active');
      if(alive.length===1) alive[0].outcome='winner';
      else if(now>=r.endsAt) for(const p of alive) p.outcome='draw';
    }
    if(now>=r.endsAt || r.players.every(p=>p.outcome!=='active')) {
      r.status='ended'; r.endsAt=now;
    }
  }
}
export function rivalryRouter() {
  const router=Router();
  router.post('/create',(req,res)=>{
    if(rooms.size>=200) {res.status(503).json({error:'Room capacity reached'});return;}
    const name=String(req.body?.name || 'Explorer').trim().slice(0,20) || 'Explorer';
    let code=''; do {code=String(randomInt(100000,1000000));} while(rooms.has(code));
    const mode:MatchMode=req.body?.mode==='last-standing' ? 'last-standing' : 'rivalry';
    const seed=randomInt(1,1000000), p=makePlayer(name,seed,mode), now=Date.now();
    const r:Room={code,seed,mode,status:'waiting',startedAt:0,endsAt:0,players:[p],lastTick:now,createdAt:now,
      solids:Object.fromEntries(dimensions.map(d=>[d,solidLayout(seed,d)])) as Record<Dimension,Solid[]>,
      features:Object.fromEntries(dimensions.map(d=>[d,realmFeatures(d,seed)])) as Record<Dimension,RealmFeature[]>};
    rooms.set(code,r); res.json({code,playerId:p.context.playerId,token:p.token,room:view(r)});
  });
  router.post('/:code/join',(req,res)=>{
    const r=rooms.get(req.params.code);
    if(!r || r.status!=='waiting' || r.players.length>=rivalryRules.players) {res.status(404).json({error:'Room unavailable'});return;}
    const p=makePlayer(String(req.body?.name || 'Explorer').trim().slice(0,20) || 'Explorer',r.seed,r.mode);
    r.players.push(p); start(r,Date.now());
    res.json({code:r.code,playerId:p.context.playerId,token:p.token,room:view(r)});
  });
  router.post('/:code/update',(req,res)=>{
    const r=rooms.get(req.params.code), p=r?.players.find(p=>p.token===req.body?.token);
    if(!r || !p) {res.status(404).json({error:'Room unavailable'});return;}
    const input=req.body?.input;
    if(input && Number.isFinite(input.x) && Number.isFinite(input.z)) {
      p.input={x:Math.max(-1,Math.min(1,input.x)),z:Math.max(-1,Math.min(1,input.z)),
        run:input.run===true,extracting:input.extracting===true,gather:input.gather===true,jump:input.jump===true};
    }
    p.lastInput=Date.now(); res.json(view(r));
  });
  router.post('/:code/leave',(req,res)=>{
    const r=rooms.get(req.params.code), p=r?.players.find(p=>p.token===req.body?.token);
    if(!r || !p) {res.status(404).json({error:'Room unavailable'});return;}
    if(r.status==='waiting') rooms.delete(r.code);
    else if(p.outcome==='active') p.outcome='forfeit';
    res.json({ok:true});
  });
  return router;
}
setInterval(()=>tickRooms(),33).unref();
