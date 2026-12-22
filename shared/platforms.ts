import type { Dimension } from './contracts.js';
import { height } from './terrain.js';

export type Platform={x:number;y:number;z:number;halfX:number;halfZ:number;halfY:number};
const bases=new Map<string,number>();
function base(d:Dimension,x:number,z:number,span:number,seed:number) {
  const key=d+':'+seed;
  if(!bases.has(key)) {
    let highest=-Infinity;
    for(let dx=-span;dx<=span;dx+=1) for(let dz=-2;dz<=2;dz+=1) highest=Math.max(highest,height(x+dx,z+dz,d,seed));
    if(bases.size>=32) bases.clear();
    bases.set(key,highest);
  }
  return bases.get(key)!;
}
export function platformAt(d:Dimension,t:number,seed=0):Platform|null {
  if(d==='NIDAVELLIR') {
    const x=-35+Math.sin(t*.45)*4, z=-16;
    return {x,z,y:base(d,-35,z,6,seed)+.15,halfX:1.8,halfZ:1.5,halfY:.2};
  }
  if(d==='ASGARD') {
    // A magically suspended terrace follows a bounded, repeatable path.
    return {x:-32+Math.sin(t*.3)*2,z:-36,y:base(d,-32,-36,5,seed)+.55+Math.sin(t*.4)*.2,halfX:2.2,halfZ:2,halfY:.25};
  }
  return null;
}
export function onPlatform(p:Platform,x:number,z:number,feet:number) {
  return Math.abs(x-p.x)<p.halfX+.15 && Math.abs(z-p.z)<p.halfZ+.15 && Math.abs(feet-(p.y+p.halfY))<.4;
}
