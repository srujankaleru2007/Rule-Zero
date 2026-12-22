import test from 'node:test';
import assert from 'node:assert/strict';
import { createEcosystem, advanceEcosystem, harvestPlant, nearbyHerb } from '../shared/ecosystem';
import { stepStamina, stepTemperature, temperatureDamage } from '../shared/realmPhysics';
import { riverDistance } from '../shared/terrain';

test('Vanaheim habitats and simulation are reproducible',()=>{
  const a=createEcosystem(42), b=createEcosystem(42);
  assert.deepEqual(a,b);
  assert.ok(a.plants.every(p=>riverDistance(p.x,p.z,'VANAHEIM',42)>=6 && p.moisture>0));
  advanceEcosystem(a,20,{x:0,z:22}); advanceEcosystem(b,20,{x:0,z:22});
  assert.deepEqual(a,b);
  assert.ok(a.animals.every(c=>Number.isFinite(c.x) && c.energy>=0));
});
test('herbs can be gathered once and regenerate after cooldown',()=>{
  const eco=createEcosystem(12), p=eco.plants[0];
  assert.ok(nearbyHerb(eco,p.x,p.z,0));
  assert.ok(harvestPlant(eco,p.x,p.z,0));
  assert.equal(harvestPlant(eco,p.x,p.z,1),false);
  advanceEcosystem(eco,45);
  assert.ok(harvestPlant(eco,p.x,p.z,45));
});
test('creatures flee threats and predators pursue nearby prey',()=>{
  const eco=createEcosystem(1);
  eco.animals=[{x:0,z:0,heading:0,species:'grazer',state:'rest',energy:70,health:60,deadUntil:0},
    {x:4,z:0,heading:0,species:'stalker',state:'rest',energy:50,health:90,deadUntil:0}];
  advanceEcosystem(eco,1);
  assert.equal(eco.animals[0].state,'flee');
  assert.equal(eco.animals[1].state,'hunt');
});
test('stamina and regulated temperature stay bounded',()=>{
  assert.equal(stepStamina(2,true,false,1),0);
  assert.equal(stepStamina(99,false,false,1),100);
  assert.ok(stepStamina(50,false,true,1)<50);
  let body=37;
  for(let i=0;i<600;i++) body=stepTemperature(body,0,0,'VANAHEIM',1);
  assert.equal(body,37); assert.equal(temperatureDamage(body,1),0);
});
