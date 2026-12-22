import type { Dimension } from './contracts.js';
import { seededRandom } from './rivalry.js';

export type RealmFeature={x:number;z:number;radius:number;kind:'gust'|'prism'|'press'|'mist'|'fault';phase:number};
const featureKinds:Partial<Record<Dimension,RealmFeature['kind']>>={
  ASGARD:'gust',ALFHEIM:'prism',NIDAVELLIR:'press',HELHEIM:'mist',JOTUNHEIM:'fault'
};
export function realmFeatures(d:Dimension,seed:number):RealmFeature[] {
  const kind=featureKinds[d]; if(!kind) return [];
  const rng=seededRandom(seed^0x19a27);
  return Array.from({length:6},()=>({x:(rng()-.5)*150,z:(rng()-.5)*150,
    radius:2.5+rng()*2,kind,phase:rng()*Math.PI*2}));
}
export function featureStrength(f:RealmFeature,t:number) {
  return Math.max(0,Math.sin(t*.7+f.phase));
}
export function featureDamage(features:RealmFeature[],t:number,x:number,z:number,dt:number) {
  return features.some(f=>(f.kind==='press'||f.kind==='mist'||f.kind==='fault') &&
    featureStrength(f,t)>.72 && Math.hypot(f.x-x,f.z-z)<f.radius) ? 7*Math.max(0,dt) : 0;
}
export function featureWind(features:RealmFeature[],t:number,x:number,z:number) {
  let force=0;
  for(const f of features) if(f.kind==='gust' && Math.hypot(f.x-x,f.z-z)<f.radius*2)
    force+=featureStrength(f,t)*3;
  return force;
}
