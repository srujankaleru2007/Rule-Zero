import test from 'node:test';
import assert from 'node:assert/strict';
import { plants, wildlife, rockfalls, weatherAt } from '../shared/environment';

test('environment events and wildlife are repeatable',()=>{
  assert.deepEqual(rockfalls('MUSPELHEIM',2,42),rockfalls('MUSPELHEIM',2,42));
  assert.equal(rockfalls('NIFLHEIM',2,42).length,0);
  assert.ok(rockfalls('JOTUNHEIM',2,42).length>0);
  assert.deepEqual(wildlife(42,12),wildlife(42,12));
  assert.ok(plants(42,30).every(p=>p.growth>0 && p.growth<=1));
  assert.ok(weatherAt('NIFLHEIM',5,42).visibility>0);
});
