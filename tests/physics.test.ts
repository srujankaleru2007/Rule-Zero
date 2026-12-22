import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { initPhysics, ExplorerPhysics } from '../src/physics';
import { createWorld, disposeGroup, height } from '../src/world';
import { riverX, waterLevel, solidLayout } from '../shared/geography';
import { dimensions } from '../shared/contracts';
import { platformAt } from '../shared/platforms';

test('Rapier supports grounding, movement and dimension reconstruction', async () => {
  await initPhysics();
  const feet=new THREE.Vector3(0,height(0,22,'MUSPELHEIM')+.08,22);
  for (const dimension of dimensions) {
    const world=createWorld(dimension,42);
    feet.set(0,height(0,22,dimension,42)+.08,22);
    const physics=new ExplorerPhysics((world.children[0] as THREE.Mesh).geometry,feet,42,dimension);
    const startX=feet.x, startZ=feet.z;
    let grounded=false;
    for(let i=0;i<30;i++) grounded=physics.move(feet,{x:.03,y:-.04,z:0});
    assert.ok(grounded,dimension+' should be grounded');
    assert.ok(feet.x>startX+.3);
    assert.ok(Math.abs(feet.z-startZ)<.8,dimension+' lateral slope projection should remain bounded');
    assert.ok(Number.isFinite(physics.cameraDistance(feet.clone().add(new THREE.Vector3(0,1.4,0)),feet.clone().add(new THREE.Vector3(0,2,5)))));
    physics.free(); disposeGroup(world);
  }
});

test('rivers have distinct frozen or submerged beds and raised banks',()=>{
  for(const d of dimensions) {
    const x=riverX(0,d,42);
    if(d==='NIFLHEIM') assert.ok(height(x,0,d,42)>waterLevel);
    else assert.ok(height(x,0,d,42)<waterLevel-1);
    assert.ok(height(x+9,0,d,42)>waterLevel);
  }
});

test('visible rock geometry blocks the Rapier capsule',async()=>{
  await initPhysics();
  const d='MUSPELHEIM', seed=42, world=createWorld(d,seed);
  const rock=solidLayout(seed,d).find(s=>s.shape==='rock' && s.rx>1.5)!;
  const feet=new THREE.Vector3(rock.x-rock.rx-1.5,height(rock.x,rock.z,d)+rock.height*.2,rock.z);
  const physics=new ExplorerPhysics((world.children[0] as THREE.Mesh).geometry,feet,seed,d);
  for(let i=0;i<40;i++) physics.move(feet,{x:.08,y:0,z:0});
  assert.ok(feet.x<rock.x+.2,'capsule should not pass through the rock');
  physics.free(); disposeGroup(world);
});

test('moving realm platforms carry a grounded player',async()=>{
  await initPhysics();
  for(const d of ['ASGARD','NIDAVELLIR'] as const) {
    const world=createWorld(d,42), p=platformAt(d,0,42)!;
    const feet=new THREE.Vector3(p.x,p.y+p.halfY+.03,p.z);
    const physics=new ExplorerPhysics((world.children[0] as THREE.Mesh).geometry,feet,42,d);
    physics.updatePlatform(1,feet);
    assert.ok(Math.abs(feet.x-platformAt(d,1,42)!.x)<.001);
    const grounded=physics.move(feet,{x:0,y:-.05,z:0});
    assert.ok(grounded,'platform supports the capsule');
    physics.free(); disposeGroup(world);
  }
});
