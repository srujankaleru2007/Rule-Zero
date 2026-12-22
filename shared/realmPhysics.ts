import type { Dimension } from './contracts.js';
import { inWater, solidLayout, blocksGround } from './geography.js';
import { height, terrainSurfaceHeight, riverDistance, riverWidth } from './terrain.js';

export const PHYSICS_STEP=1/60;
export function surfaceTraction(d:Dimension,x:number,z:number,seed=0) {
  const bank=riverDistance(x,z,d,seed);
  if(d==='NIFLHEIM') return bank<4 ? .3 : .8;
  if(d==='VANAHEIM' || d==='MIDGARD') return bank<9 ? .75 : 1;
  if(d==='HELHEIM') return .85;
  if(d==='JOTUNHEIM') return .9;
  return 1;
}
export function stepStamina(stamina:number,running:boolean,swimming:boolean,dt:number) {
  const rate=swimming ? -7 : running ? -14 : 19;
  return Math.max(0,Math.min(100,stamina+rate*Math.max(0,dt)));
}
export type RealmPhysicsProfile={
  gravity:number; traction:number; ambientTemperature:number; waterTemperature:number;
  windX:number; windZ:number; liquidHeat:number; temperatureRate:number;
};
export const realmPhysics:Record<Dimension,RealmPhysicsProfile>={
  ASGARD:{gravity:.82,traction:17,ambientTemperature:18,waterTemperature:14,windX:2.1,windZ:.8,liquidHeat:0,temperatureRate:.08},
  HELHEIM:{gravity:1,traction:13,ambientTemperature:-16,waterTemperature:-4,windX:.3,windZ:.2,liquidHeat:0,temperatureRate:.1},
  MIDGARD:{gravity:1,traction:18,ambientTemperature:21,waterTemperature:17,windX:.15,windZ:.1,liquidHeat:0,temperatureRate:.08},
  VANAHEIM:{gravity:1,traction:17,ambientTemperature:23,waterTemperature:16,windX:.35,windZ:.2,liquidHeat:0,temperatureRate:.08},
  MUSPELHEIM:{gravity:1,traction:18,ambientTemperature:44,waterTemperature:85,windX:.4,windZ:0,liquidHeat:18,temperatureRate:.12},
  NIFLHEIM:{gravity:1,traction:10,ambientTemperature:-28,waterTemperature:-12,windX:1.5,windZ:.5,liquidHeat:0,temperatureRate:.10},
  ALFHEIM:{gravity:1,traction:18,ambientTemperature:19,waterTemperature:12,windX:.3,windZ:0,liquidHeat:0,temperatureRate:.08},
  NIDAVELLIR:{gravity:1,traction:18,ambientTemperature:32,waterTemperature:35,windX:0,windZ:0,liquidHeat:0,temperatureRate:.10},
  JOTUNHEIM:{gravity:1.1,traction:16,ambientTemperature:-8,waterTemperature:2,windX:1,windZ:.5,liquidHeat:0,temperatureRate:.09},
  VOID:{gravity:.85,traction:14,ambientTemperature:15,waterTemperature:15,windX:0,windZ:0,liquidHeat:0,temperatureRate:.08}
};
export function stepTemperature(body:number,x:number,z:number,d:Dimension,dt:number,seed=0) {
  const p=realmPhysics[d], wet=inWater(x,z,d,seed);
  const lava=d==='MUSPELHEIM' && riverDistance(x,z,d,seed)<riverWidth(z,d,seed)+1;
  const ambient=lava ? p.waterTemperature : wet ? p.waterTemperature : p.ambientTemperature;
  // Core temperature is regulated in temperate air.
  const equilibrium=37+Math.max(0,ambient-28)*.65-Math.max(0,16-ambient)*.45;
  // Exposure changes slowly; a bounded rate keeps short visits survivable.
  const rate=equilibrium===37 && !wet ? Math.max(.3,p.temperatureRate) : p.temperatureRate*(wet?2:1);
  return body+(equilibrium-body)*(1-Math.exp(-rate*Math.max(0,dt)));
}
export function temperatureDamage(body:number,dt:number) {
  return (Math.max(0,body-39)+Math.max(0,34-body))*Math.max(0,dt)*.18;
}
export function lavaDamage(d:Dimension,x:number,z:number,seed:number,dt:number) {
  return d==='MUSPELHEIM' && riverDistance(x,z,d,seed)<riverWidth(z,d,seed)+.4 ? 18*Math.max(0,dt) : 0;
}
export function destinationPlacement(x:number,y:number,z:number,from:Dimension,to:Dimension,seed:number) {
  const solids=solidLayout(seed,to);
  const above=Math.max(0,Math.min(1.5,y-terrainSurfaceHeight(x,z,from,seed)));
  for(let i=0;i<=160;i++) {
    const radius=i===0 ? 0 : .65*Math.sqrt(i), angle=i*2.399963;
    const xx=x+Math.cos(angle)*radius, zz=z+Math.sin(angle)*radius;
    if(Math.abs(xx)>105 || Math.abs(zz)>105 || lavaDamage(to,xx,zz,seed,1)>0) continue;
    const floor=terrainSurfaceHeight(xx,zz,to,seed)+.08, feet=floor+above;
    const blocked=solids.some(s=>{
      const dx=xx-s.x,dz=zz-s.z,c=Math.cos(s.angle),sn=Math.sin(s.angle);
      const lx=c*dx-sn*dz,lz=sn*dx+c*dz;
      const inside=s.shape==='beam' || s.shape==='building'
        ? Math.abs(lx)<s.rx+.4 && Math.abs(lz)<s.rz+.4
        : (lx/(s.rx+.4))**2+(lz/(s.rz+.4))**2<1;
      if(!inside) return false;
      const bottom=height(s.x,s.z,to,seed)+s.offset;
      return feet+1.7>bottom && feet<bottom+s.height;
    });
    if(!blocked) return {x:xx,y:feet,z:zz};
  }
  return {x,y:destinationFeet(x,y,z,to,seed),z};
}
export function destinationFeet(x:number,y:number,z:number,d:Dimension,seed:number) {
  let floor=height(x,z,d,seed);
  for(const s of solidLayout(seed,d)) {
    if(!blocksGround(x,z,s,.4)) continue;
    const bottom=height(s.x,s.z,d,seed)+s.offset, top=bottom+s.height;
    if(y+1.7>bottom && y<top+.1) floor=Math.max(floor,top+.12);
  }
  return Math.max(y,floor+.08);
}
