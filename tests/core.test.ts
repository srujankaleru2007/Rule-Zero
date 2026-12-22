import test from 'node:test';
import assert from 'node:assert/strict';
import { bounds, dimensions, shiftDimensions, dimensionCues } from '../shared/contracts.js';
import { fallback, validateDecision, decide } from '../server/director.js';
import { height, random } from '../src/world.js';
const context = { playerId:'player-a', currentDimension:'MUSPELHEIM' as const, seed:42, energy:3, survivalSeconds:20, shifts:0 };
test('fallback is repeatable and valid for every dimension', () => {
  for (const currentDimension of dimensions) {
    const c = { ...context,currentDimension };
    const d = fallback(c);
    assert.deepEqual(d,fallback(c));
    assert.notEqual(d.nextDimension,currentDimension);
    assert.equal(d.transitionCue,dimensionCues[d.nextDimension]);
    assert.deepEqual(validateDecision(d,currentDimension),d);
    assert.ok(d.shiftDelaySeconds >= bounds.minDelay && d.shiftDelaySeconds <= bounds.maxDelay);
  }
});

test('worlds have distinct relief and active realms can be selected by the Director',()=>{
  for(const current of dimensions) {
    const shapes=new Set(dimensions.map(d=>[[-63,17],[3,11],[42,-39],[-21,-64]].map(([x,z])=>height(x,z,d).toFixed(3)).join(',')));
    assert.equal(shapes.size,dimensions.length);
    for(const nextDimension of shiftDimensions.filter(d=>d!==current)) {
      const decision={...fallback({...context,currentDimension:current}),nextDimension,globalEvent:'NONE',transitionCue:dimensionCues[nextDimension]};
      assert.ok(validateDecision(decision,current));
    }
  }
});

test('Void cannot be selected for a normal shift',()=>{
  const decision={...fallback(context),nextDimension:'VOID',transitionCue:dimensionCues.VOID,globalEvent:'NONE'};
  assert.equal(validateDecision(decision,context.currentDimension),null);
});
test('invalid proposals are rejected', () => {
  const d=fallback(context);
  for (const invalid of [null, {}, {...d,nextDimension:context.currentDimension}, {...d,shiftDelaySeconds:0},
    {...d,globalEvent:'UNKNOWN'}, {...d,modifiers:{...d.modifiers,gravity:Infinity}},
    {...d,modifiers:{...d.modifiers,friction:-1}}])
    assert.equal(validateDecision(invalid,context.currentDimension),null);
});
test('provider-free director stays playable', async () => {
  if (!process.env.AI_API_KEY || process.env.AI_API_KEY==='replace_with_your_key') {
    const result=await decide(context);
    assert.equal(result.source,'fallback');
    assert.ok(validateDecision(result.decision,context.currentDimension));
  }
});
test('terrain shares stable coordinates while changing shape', () => {
  assert.equal(height(12,25,'MUSPELHEIM'),height(12,25,'MUSPELHEIM'));
  assert.notEqual(height(12,25,'MUSPELHEIM'),height(12,25,'NIFLHEIM'));
  const a=random(123), b=random(123);
  for(let i=0;i<20;i++) assert.equal(a(),b());
});
