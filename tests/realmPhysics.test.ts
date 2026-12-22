import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensions } from '../shared/contracts';
import { realmPhysics, stepTemperature, temperatureDamage, destinationFeet, PHYSICS_STEP } from '../shared/realmPhysics';
import { height } from '../shared/terrain';

test('realm profiles and temperature exposure are bounded',()=>{
  assert.equal(PHYSICS_STEP,1/60);
  for(const d of dimensions) assert.ok(realmPhysics[d].gravity>0 && realmPhysics[d].traction>0);
  assert.ok(stepTemperature(37,0,0,'MUSPELHEIM',10)>37);
  assert.ok(stepTemperature(37,0,0,'NIFLHEIM',10)<37);
  assert.equal(temperatureDamage(37,1),0);
  assert.ok(temperatureDamage(30,1)>0 && temperatureDamage(42,1)>0);
});
test('shift placement preserves horizontal coordinates above destination terrain',()=>{
  for(const d of dimensions) {
    const y=destinationFeet(12,-20,25,d,42);
    assert.ok(y>=height(12,25,d,42));
    assert.ok(Number.isFinite(y));
  }
});
