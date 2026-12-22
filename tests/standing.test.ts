import test from 'node:test';
import assert from 'node:assert/strict';
import { exposureRate, inShelter, shelterPhase, shelters, standingRules } from '../shared/rivalry.js';

test('exposure escalates and active shelters rotate on schedule',()=>{
  assert.equal(exposureRate(0),0);
  assert.equal(exposureRate(20),1.2);
  assert.equal(exposureRate(80),2.2);
  assert.equal(exposureRate(200),5);
  assert.equal(inShelter(shelters[0].x,shelters[0].z,0),true);
  assert.equal(inShelter(shelters[0].x,shelters[0].z,60),false);
  assert.equal(inShelter(shelters[1].x,shelters[1].z,60),true);
  assert.equal(shelterPhase(299),4);
  assert.ok(standingRules.resourceCount<36);
});
