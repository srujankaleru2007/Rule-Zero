import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftDimensions, realmTickets, otherDimension } from '../shared/contracts';
import { spawnRealm, spawnPosition } from '../shared/spawn';
import { terrainSurfaceHeight, riverDistance, riverWidth } from '../shared/terrain';
import { lavaDamage } from '../shared/realmPhysics';

test('every playable realm can be selected for a safe spawn',()=>{
  const tickets=realmTickets();
  assert.equal(tickets.filter(d=>d==='MUSPELHEIM').length,4);
  assert.deepEqual(new Set(tickets.map((_,i)=>spawnRealm(i))),new Set(shiftDimensions));
  for(const current of shiftDimensions) {
    const choices=realmTickets(current);
    assert.ok(choices.every(d=>d!==current));
    assert.equal(choices.filter(d=>d==='MUSPELHEIM').length,current==='MUSPELHEIM'?0:4);
    assert.deepEqual(choices.map((_,i)=>otherDimension(current,i)),choices);
  }
  for(const realm of shiftDimensions) for(const seed of [42,82411,123456]) {
    const p=spawnPosition(realm,seed);
    assert.deepEqual(p,spawnPosition(realm,seed));
    assert.ok(p.y>=terrainSurfaceHeight(p.x,p.z,realm,seed));
    assert.ok(riverDistance(p.x,p.z,realm,seed)>=riverWidth(p.z,realm,seed)+1);
    assert.equal(lavaDamage(realm,p.x,p.z,seed,1),0);
  }
});
