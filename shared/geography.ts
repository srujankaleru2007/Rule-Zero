import { energyLocations, seededRandom, shelters, worldLandmarks } from './rivalry.js';
import { extractionRules } from './solo.js';
import type { Dimension } from './contracts.js';
import { riverDistance, forestTrailDistance } from './terrain.js';
export { waterLevel, riverX, riverDistance, riverWidth } from './terrain.js';

export type Solid = {
  x:number; z:number; rx:number; rz:number; height:number; offset:number; angle:number;
  shape:'rock'|'spire'|'pillar'|'beam'|'trunk'|'building';
};
export function solidLayout(seed:number,dimension:Dimension):Solid[] {
  const rng=seededRandom(seed^0x71ba33);
  const protectedPoints=[{x:0,z:22},extractionRules,...shelters,...energyLocations(seed),...worldLandmarks];
  if(dimension==='NIDAVELLIR') protectedPoints.push({x:-35,z:-16});
  if(dimension==='ASGARD') protectedPoints.push({x:-32,z:-36});
  if(dimension==='MIDGARD') protectedPoints.push({x:-40,z:31});
  const solids:Solid[]=[];
  for(let i=0;i<170;i++) {
    const x=(rng()-.5)*204,z=(rng()-.5)*204,r=.45+rng()*1.65;
    const h=r*(.9+rng()*1.4), angle=rng()*Math.PI*2;
    if(protectedPoints.some(p=>Math.hypot(x-p.x,z-p.z)<r+2.1)) continue;
    if(dimension==='VANAHEIM' && forestTrailDistance(x,z)<3.1+r) continue;
    const spire=(dimension==='NIFLHEIM' || dimension==='VOID' || dimension==='ALFHEIM' || dimension==='HELHEIM') && i%3===0;
    const column=dimension==='NIDAVELLIR' && i%3===0;
    const tree=(dimension==='ALFHEIM' || dimension==='VANAHEIM' || dimension==='HELHEIM' || dimension==='MIDGARD') && i%3===1;
    solids.push({x,z,rx:tree?r*.32:r,rz:tree?r*.32:r*.85,height:tree?Math.max(4,h*2.3):spire?h*2.1:column?h*1.8:h,
      offset:-h*.22,angle,shape:tree?'trunk':spire?'spire':column?'pillar':'rock'});
  }
  if(dimension==='ASGARD') for(const p of [{x:-42,z:20},{x:42,z:-40},{x:-48,z:-52}]) {
    // Suspended stone terraces are held aloft by the realm's magic.
    solids.push({...p,rx:5,rz:4,height:1.2,offset:9,angle:0,shape:'beam'});
  }
  if(dimension==='MIDGARD') for(const p of [{x:-36,z:26},{x:-45,z:26},{x:-36,z:36},{x:-45,z:36}])
    solids.push({...p,rx:2.8,rz:2.3,height:3.2,offset:-.3,angle:0,shape:'building'});
  if(dimension!=='MIDGARD') for(const p of worldLandmarks) {
    const tall=dimension==='JOTUNHEIM'?24:dimension==='ASGARD'?20:dimension==='HELHEIM'?18:15;
    const span=dimension==='JOTUNHEIM'?5.5:dimension==='ASGARD'?5:3.8;
    for(const side of [-1,1]) solids.push({x:p.x+side*span,z:p.z,rx:dimension==='JOTUNHEIM'?2.2:1.35,rz:1.65,height:tall,offset:-1,angle:0,shape:'pillar'});
    solids.push({x:p.x,z:p.z,rx:span+1.5,rz:1.8,height:2.5,offset:tall-3,angle:0,shape:'beam'});
  }
  return solids;
}
export function blocksGround(x:number,z:number,solid:Solid,margin=.3) {
  if(solid.shape==='beam') return false;
  const dx=x-solid.x,dz=z-solid.z,c=Math.cos(solid.angle),s=Math.sin(solid.angle);
  const lx=c*dx-s*dz,lz=s*dx+c*dz;
  if(solid.shape==='building') return Math.abs(lx)<solid.rx+margin && Math.abs(lz)<solid.rz+margin;
  return (lx/(solid.rx+margin))**2+(lz/(solid.rz+margin))**2<1;
}
export function inWater(x:number,z:number,d:Dimension='VANAHEIM',seed=0) {
  return d!=='NIFLHEIM' && d!=='MUSPELHEIM' && riverDistance(x,z,d,seed)<4;
}
