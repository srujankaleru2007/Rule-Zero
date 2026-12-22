import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorld, prepareWorld, disposeGroup } from '../src/world';
import { ExplorerPhysics, initPhysics } from '../src/physics';
import { createEcosystem } from '../shared/ecosystem';
import { height, terrainSurfaceHeight, riverX, waterLevel, forestTrailDistance } from '../shared/terrain';
import { inWater, solidLayout } from '../shared/geography';
import { destinationPlacement, lavaDamage, surfaceTraction } from '../shared/realmPhysics';
import { advanceEcosystem } from '../shared/ecosystem';

test('volcanic and frozen worlds have different geometry, hazards and collision', async()=>{
  await initPhysics();
  const seed=82411, fire='MUSPELHEIM', ice='NIFLHEIM';
  const a=createWorld(fire,seed), b=createWorld(ice,seed);
  const ag=(a.children[0] as THREE.Mesh).geometry, bg=(b.children[0] as THREE.Mesh).geometry;
  const av=ag.getAttribute('position'), bv=bg.getAttribute('position');
  let difference=0;
  for(let i=0;i<av.count;i+=113) difference+=Math.abs(av.getY(i)-bv.getY(i));
  assert.ok(difference>100);
  assert.notEqual(riverX(25,fire,seed),riverX(25,ice,seed));
  const lavaX=riverX(0,fire,seed), iceX=riverX(0,ice,seed);
  assert.ok(lavaDamage(fire,lavaX,0,seed,1)>0);
  assert.equal(inWater(lavaX,0,fire,seed),false);
  assert.equal(inWater(iceX,0,ice,seed),false);
  assert.ok(height(iceX,0,ice,seed)>waterLevel);
  assert.ok(surfaceTraction(ice,iceX,0,seed)<surfaceTraction(fire,iceX,0,seed));
  const x=0,z=22, oldY=height(x,z,fire,seed)+.08;
  const dest=destinationPlacement(x,oldY,z,fire,ice,seed);
  assert.ok(Math.hypot(dest.x-x,dest.z-z)<2);
  assert.ok(dest.y>=terrainSurfaceHeight(dest.x,dest.z,ice,seed));
  const feet=new THREE.Vector3(dest.x,dest.y,dest.z);
  const physics=new ExplorerPhysics(bg,feet,seed,ice);
  let grounded=false;
  for(let i=0;i<12;i++) grounded=physics.move(feet,{x:0,y:-.04,z:0});
  assert.ok(grounded,'destination collision must support the player');
  physics.free(); disposeGroup(a); disposeGroup(b);
});

test('preparation cancels and repeat generation is deterministic',async()=>{
  const seed=42, eco=createEcosystem(seed,'NIFLHEIM');
  let checks=0;
  const cancelled=await prepareWorld('NIFLHEIM',seed,eco,()=>++checks>2);
  assert.equal(cancelled,null);
  const a=await prepareWorld('NIFLHEIM',seed,eco,()=>false);
  const b=createWorld('NIFLHEIM',seed);
  assert.ok(a);
  const pa=(a.children[0] as THREE.Mesh).geometry.getAttribute('position').array;
  const pb=(b.children[0] as THREE.Mesh).geometry.getAttribute('position').array;
  assert.deepEqual(pa,pb);
  let disposed=0;
  (a.children[0] as THREE.Mesh).geometry.addEventListener('dispose',()=>disposed++);
  disposeGroup(a); disposeGroup(b);
  assert.equal(disposed,1);
});

test('Vanaheim keeps solid vegetation and rocks off the walking trail',()=>{
  for(const s of solidLayout(42,'VANAHEIM'))
    if(s.shape==='trunk' || s.shape==='rock') assert.ok(forestTrailDistance(s.x,s.z)>=3.1+s.rx*.9);
});

test('dense ecosystems remain deterministic with spatial simulation',()=>{
  const make=()=>{
    const eco=createEcosystem(42,'VANAHEIM');
    const original=[...eco.animals];
    for(let i=1;i<8;i++) for(const animal of original)
      eco.animals.push({...animal,x:animal.x+Math.sin(i)*4,z:animal.z+Math.cos(i)*4});
    return eco;
  };
  const a=make(), b=make();
  for(let tick=1;tick<=12;tick++) {
    advanceEcosystem(a,tick,{x:0,z:22});
    advanceEcosystem(b,tick,{x:0,z:22});
  }
  assert.deepEqual(a.animals,b.animals);
  assert.ok(a.animals.every(p=>Number.isFinite(p.x) && Number.isFinite(p.z)));
});
