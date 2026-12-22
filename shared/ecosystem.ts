import { seededRandom } from './rivalry.js';
import { riverDistance, forestTrailDistance } from './terrain.js';
import { solidLayout, blocksGround, type Solid } from './geography.js';
import { realmLife, realmBehaviour } from './realmLife.js';
import type { Dimension } from './contracts.js';

export type Plant={x:number;z:number;species:'fern'|'meadow';growth:number;moisture:number;readyAt:number};
export type Creature={x:number;z:number;heading:number;species:'grazer'|'stalker';state:'rest'|'roam'|'feed'|'flee'|'hunt'|'defend'|'dead';energy:number;health:number;deadUntil:number;homeX?:number;homeZ?:number;previousX?:number;previousZ?:number};
export const speciesRules={
  grazer:{mass:45,health:60,speed:.8,fleeSpeed:2.4,detection:7,food:'plants'},
  stalker:{mass:70,health:90,speed:1.1,fleeSpeed:0,detection:12,food:'grazer'}
} as const;
export type Ecosystem={plants:Plant[];animals:Creature[];time:number;seed:number;dimension:Dimension;solids:Solid[]};
// Stable ordering keeps ecological decisions reproducible across clients.
function spatialIndex<T extends {x:number;z:number}>(items:T[],size=12) {
  const cells=new Map<string,Set<number>>(), locations=new Map<number,string>();
  const key=(x:number,z:number)=>Math.floor(x/size)+','+Math.floor(z/size);
  const update=(i:number)=>{
    const item=items[i], next=key(item.x,item.z), previous=locations.get(i);
    if(previous===next) return;
    if(previous) cells.get(previous)?.delete(i);
    let cell=cells.get(next);
    if(!cell) {cell=new Set();cells.set(next,cell);}
    cell.add(i);locations.set(i,next);
  };
  items.forEach((_,i)=>update(i));
  const nearby=(x:number,z:number,r:number)=>{
    const ids:number[]=[];
    for(let iz=Math.floor((z-r)/size);iz<=Math.floor((z+r)/size);iz++)
      for(let ix=Math.floor((x-r)/size);ix<=Math.floor((x+r)/size);ix++)
        for(const i of cells.get(ix+','+iz) ?? []) ids.push(i);
    return ids.sort((a,b)=>a-b).map(i=>items[i]).filter(p=>Math.hypot(p.x-x,p.z-z)<r);
  };
  return {update,nearby};
}
export function createEcosystem(seed:number,dimension:Dimension='VANAHEIM'):Ecosystem {
  const rng=seededRandom(seed^0x5731);
  const solids=solidLayout(seed,dimension);
  const suitable=(x:number,z:number,margin:number)=>riverDistance(x,z,dimension,seed)>=6 &&
    (dimension!=='VANAHEIM' || forestTrailDistance(x,z)>2.5) && !solids.some(s=>blocksGround(x,z,s,margin));
  const plants=Array.from({length:140},(_,i)=>{
    let x=(rng()-.5)*180,z=(rng()-.5)*180;
    if(i===0) {
      x=2;z=18;
      for(let n=0;n<100 && !suitable(x,z,.2);n++) {
        x=2+Math.cos(n*2.4)*(.5+Math.sqrt(n)*.5);z=18+Math.sin(n*2.4)*(.5+Math.sqrt(n)*.5);
      }
    }
    while(!suitable(x,z,.2)) {x=(rng()-.5)*180;z=(rng()-.5)*180;}
    const moisture=Math.max(.1,1-riverDistance(x,z,dimension,seed)/45);
    return {x,z,species:i%2?'fern' as const:'meadow' as const,moisture,growth:i===0 ? .7 : .3+moisture*.6,readyAt:0};
  });
  const population=realmLife[dimension].population, grazers=population-2;
  const animals:Creature[]=Array.from({length:population},(_,i)=>{
    let x=(rng()-.5)*140,z=(rng()-.5)*140;
    while(!suitable(x,z,.5) || Math.hypot(x,z-22)<10) {x=(rng()-.5)*140;z=(rng()-.5)*140;}
    return {x,z,homeX:x,homeZ:z,heading:rng()*6.28,species:i<grazers?'grazer':'stalker',state:'roam',energy:70,health:i<grazers?60:90,deadUntil:0};
  });
  return {plants,animals,time:0,seed,dimension,solids};
}
export function nearbyHerb(eco:Ecosystem,x:number,z:number,time:number) {
  return eco.plants.some(p=>Math.hypot(p.x-x,p.z-z)<2 && p.growth>=.45 && p.readyAt<=time);
}
// One-second ecological ticks keep behaviour inexpensive and reproducible.
export function advanceEcosystem(eco:Ecosystem,target:number,player?:{x:number;z:number}) {
  if(eco.time+1>target) return;
  const animals=spatialIndex(eco.animals), plants=spatialIndex(eco.plants);
  const growthRate=realmLife[eco.dimension].growth;
  const behaviour=realmBehaviour[eco.dimension];
  // Dormant realms retain their population without replaying every missed tick.
  if(target-eco.time>5) {
    const skipped=Math.floor(target)-5-eco.time;
    for(const p of eco.plants) p.growth=Math.min(1,p.growth+skipped*(.006+p.moisture*.012)*growthRate);
    eco.time+=skipped;
  }
  while(eco.time+1<=target && eco.time<86400) {
    eco.time++;
    for(const p of eco.plants) p.growth=Math.min(1,p.growth+(.006+p.moisture*.012)*growthRate);
    for(const [index,a] of eco.animals.entries()) {
      a.previousX=a.x; a.previousZ=a.z;
      if(a.state==='dead') {
        if(eco.time<a.deadUntil) continue;
        a.health=speciesRules[a.species].health; a.energy=70; a.state='rest';
        // Reuse population slots so the habitat never exceeds its carrying capacity.
        a.x=Math.sin(eco.time+eco.seed)*65; a.z=Math.cos(eco.time*.7+eco.seed)*65;
        animals.update(index);
      }
      const threat=a.species==='grazer' && player && Math.hypot(a.x-player.x,a.z-player.z)<5 ? player :
        a.species==='grazer' ? animals.nearby(a.x,a.z,speciesRules.grazer.detection).find(b=>b.species==='stalker' && b.state!=='dead') : undefined;
      const prey=a.species==='stalker' ? animals.nearby(a.x,a.z,speciesRules.stalker.detection).find(b=>b.species==='grazer' && b.state!=='dead') : undefined;
      const food=a.species==='grazer' ? plants.nearby(a.x,a.z,4).find(p=>p.growth>.55) : undefined;
      let tx=0,tz=0,speed=0;
      const defending=a.species==='stalker' && behaviour.territorial && player &&
        Math.hypot(a.x-player.x,a.z-player.z)<3 && Math.hypot(a.x-(a.homeX ?? a.x),a.z-(a.homeZ ?? a.z))<14;
      if(defending && player) {a.state='defend';tx=player.x-a.x;tz=player.z-a.z;speed=1.4;}
      else if(threat) {a.state='flee'; tx=a.x-threat.x; tz=a.z-threat.z; speed=speciesRules.grazer.fleeSpeed;}
      else if(prey && a.energy<75) {a.state='hunt'; tx=prey.x-a.x; tz=prey.z-a.z; speed=1.7;
        if(Math.hypot(tx,tz)<1.4) {a.energy=95; prey.health=0; prey.state='dead'; prey.deadUntil=eco.time+90; speed=0;}}
      else if(food && a.energy<90) {a.state='feed'; tx=food.x-a.x; tz=food.z-a.z; speed=.5;
        if(Math.hypot(tx,tz)<1) {food.growth=Math.max(.1,food.growth-.06);a.energy=Math.min(100,a.energy+5);speed=0;}}
      else {const night=Math.floor(eco.time/90)%2===1;
        const resting=behaviour.nightActive ? !night : night;
        a.state=resting || eco.time%9<2?'rest':'roam'; a.heading+=Math.sin(eco.time*.7+a.x)*.6;
        tx=Math.sin(a.heading);tz=-Math.cos(a.heading);speed=a.state==='rest'?0:speciesRules[a.species].speed;}
      if(a.species==='grazer' && a.state==='roam') {
        const mate=animals.nearby(a.x,a.z,10).find(b=>b!==a && b.species==='grazer' && b.state!=='dead');
        if(mate) {tx+= (mate.x-a.x)*behaviour.herd*.2; tz+=(mate.z-a.z)*behaviour.herd*.2;}
      }
      speed*=behaviour.pace;
      const length=Math.hypot(tx,tz);
      if(length>0 && speed>0) {
        a.heading=Math.atan2(tx,-tz);
        const nx=Math.max(-95,Math.min(95,a.x+tx/length*speed));
        const nz=Math.max(-95,Math.min(95,a.z+tz/length*speed));
        if(riverDistance(nx,nz,eco.dimension,eco.seed)>=4 && !eco.solids.some(s=>blocksGround(nx,nz,s,.35))) {a.x=nx;a.z=nz;animals.update(index);}
        else a.heading+=Math.PI*.65;
      }
      a.energy=Math.max(0,a.energy-.12);
    }
  }
}
export function creatureDamage(eco:Ecosystem,x:number,z:number,dt:number) {
  return eco.animals.some(a=>a.state==='defend' && Math.hypot(a.x-x,a.z-z)<1.1) ? 4*Math.max(0,dt) : 0;
}
export function harvestPlant(eco:Ecosystem,x:number,z:number,time:number) {
  const p=eco.plants.find(p=>Math.hypot(p.x-x,p.z-z)<2 && p.growth>=.45 && p.readyAt<=time);
  if(!p) return false;
  p.growth=.2; p.readyAt=time+45; return true;
}
