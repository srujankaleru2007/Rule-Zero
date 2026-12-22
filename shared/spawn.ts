import { realmTickets, type Dimension } from './contracts.js';
import { terrainSurfaceHeight, riverDistance, riverWidth } from './terrain.js';
import { destinationPlacement } from './realmPhysics.js';
import { worldHazards } from './rivalry.js';

// Midgard is reserved for the ending and Void is retired.
export function spawnRealm(index:number):Dimension {
  const tickets=realmTickets();
  return tickets[Math.max(0,Math.min(tickets.length-1,Math.floor(index)))];
}

export function spawnPosition(realm:Dimension,seed:number) {
  for(let i=0;i<100;i++) {
    const r=.8*Math.sqrt(i), a=i*2.399963;
    const x=Math.cos(a)*r, z=22+Math.sin(a)*r;
    if(riverDistance(x,z,realm,seed)<riverWidth(z,realm,seed)+2) continue;
    if(worldHazards.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1)) continue;
    const p=destinationPlacement(x,terrainSurfaceHeight(x,z,realm,seed)+.08,z,realm,realm,seed);
    if(riverDistance(p.x,p.z,realm,seed)>=riverWidth(p.z,realm,seed)+1) return p;
  }
  return destinationPlacement(0,terrainSurfaceHeight(0,22,realm,seed)+.08,22,realm,realm,seed);
}
