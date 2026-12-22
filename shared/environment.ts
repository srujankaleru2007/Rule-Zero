import type { Dimension } from './contracts.js';
import { height } from './terrain.js';
import { seededRandom } from './rivalry.js';

export function weatherAt(d:Dimension,seconds:number,seed:number) {
  const wave=(Math.sin(seconds*.17+seed%97)+1)/2;
  return {wind: d==='NIFLHEIM'||d==='JOTUNHEIM'||d==='ASGARD' ? .5+wave*.5 : wave*.3,
    visibility:d==='NIFLHEIM' ? 1-wave*.42 : d==='HELHEIM' ? .65-wave*.2 : 1,
    precipitation:d==='NIFLHEIM'||d==='VANAHEIM'||d==='JOTUNHEIM' ? wave : d==='MIDGARD' ? Math.max(0,wave-.55)*1.7 : 0};
}
export type Rockfall={x:number;z:number;altitude:number;radius:number};
// Time and seed define the same ballistic event on client and server.
export function rockfalls(d:Dimension,seconds:number,seed:number):Rockfall[] {
  if(d!=='MUSPELHEIM' && d!=='JOTUNHEIM') return [];
  const cycle=Math.floor(seconds/8), age=seconds-cycle*8;
  if(age<1 || age>3.5) return [];
  const rng=seededRandom(seed^cycle);
  return Array.from({length:5},()=>{
    const x=(rng()-.5)*150,z=(rng()-.5)*150;
    const floor=height(x,z,d,seed);
    return {x,z,altitude:Math.max(floor+.4,floor+24-9.8*(age-1)**2),radius:1+rng()};
  });
}
export function rockfallDamage(d:Dimension,t:number,seed:number,x:number,y:number,z:number,dt:number) {
  return rockfalls(d,t,seed).some(r=>Math.abs(r.altitude-(y+.85))<1.5 &&
    Math.hypot(x-r.x,z-r.z)<r.radius+.3) ? 16*dt : 0;
}
export function fireFront(d:Dimension,t:number,seed:number) {
  if(d!=='MUSPELHEIM') return [];
  const rng=seededRandom(seed^0x54ab), age=t%30;
  return Array.from({length:4},()=>{
    const x=(rng()-.5)*140,z=(rng()-.5)*140;
    return {x,z,radius:Math.min(5,age*.24),active:age<24};
  }).filter(f=>f.active);
}
export function fireDamage(d:Dimension,t:number,seed:number,x:number,z:number,dt:number) {
  return fireFront(d,t,seed).some(f=>Math.hypot(x-f.x,z-f.z)<f.radius) ? 8*dt : 0;
}

export type Plant={x:number;z:number;species:'meadow'|'fern';growth:number};
export function plants(seed:number,seconds:number):Plant[] {
  const rng=seededRandom(seed^0x4162);
  return Array.from({length:140},(_,i)=>{
    const x=(rng()-.5)*180,z=(rng()-.5)*180;
    const moisture=(Math.sin(x*.08+z*.05)+1)/2;
    return {x,z,species:i%2?'meadow':'fern',growth:Math.min(1,.25+moisture*.5+seconds*.001)};
  });
}
export type Animal={x:number;z:number;state:'rest'|'roam'|'feed';heading:number};
export function wildlife(seed:number,seconds:number):Animal[] {
  const rng=seededRandom(seed^0x91ab);
  return Array.from({length:12},()=>{
    const x=(rng()-.5)*150,z=(rng()-.5)*150,phase=rng()*6.28;
    const t=seconds*.12+phase;
    return {x:x+Math.sin(t)*4,z:z+Math.cos(t)*4,
      state:Math.sin(t*2)>.5?'feed':Math.cos(t)>.1?'roam':'rest',heading:t};
  });
}
