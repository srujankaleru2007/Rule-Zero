import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftDimensions } from '../shared/contracts';
import { spawnRealm, spawnPosition } from '../shared/spawn';
import { terrainSurfaceHeight, riverDistance, riverWidth } from '../shared/terrain';
import { lavaDamage } from '../shared/realmPhysics';

test('every playable realm can be selected for a safe spawn',()=>{
  assert.deepEqual(shiftDimensions.map((_,i)=>spawnRealm(i)),shiftDimensions);
  for(const realm of shiftDimensions) for(const seed of [42,82411,123456]) {
    const p=spawnPosition(realm,seed);
    assert.deepEqual(p,spawnPosition(realm,seed));
    assert.ok(p.y>=terrainSurfaceHeight(p.x,p.z,realm,seed));
    assert.ok(riverDistance(p.x,p.z,realm,seed)>=riverWidth(p.z,realm,seed)+1);
    assert.equal(lavaDamage(realm,p.x,p.z,seed,1),0);
  }
});
