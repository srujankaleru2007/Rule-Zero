import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, shiftDimensions, dimensionCues } from '../shared/contracts';
import { fallback, validateDecision } from '../server/director';
import { realmPhysics, surfaceTraction } from '../shared/realmPhysics';
import { riverX } from '../shared/terrain';
import { realmLife, realmBehaviour } from '../shared/realmLife';
import { realmFeatures, featureDamage, featureStrength, featureWind } from '../shared/realmEvents';
import { platformAt, onPlatform } from '../shared/platforms';
import { createEcosystem, advanceEcosystem } from '../shared/ecosystem';
import { viewModes, nextView } from '../shared/views';
import { height } from '../shared/terrain';

test('camera modes cycle through every view and return to third person',()=>{
  let view:typeof viewModes[number]='third';
  const seen=new Set<string>();
  for(let i=0;i<viewModes.length;i++) {seen.add(view);view=nextView(view);}
  assert.equal(seen.size,viewModes.length); assert.equal(view,'third');
});
test('Midgard and Void are excluded from Director shifts',()=>{
  const context={playerId:'test',currentDimension:'MUSPELHEIM' as const,seed:42,energy:0,survivalSeconds:0,shifts:0};
  for(const d of ['MIDGARD','VOID'] as const) {
    assert.ok(!shiftDimensions.includes(d));
    assert.equal(validateDecision({...fallback(context),nextDimension:d,transitionCue:dimensionCues[d],globalEvent:'NONE'},context.currentDimension),null);
  }
});
test('each realm has a distinct terrain and usable ecological profile',()=>{
  const terrain=new Set<string>();
  for(const d of dimensions) {
    terrain.add([[-63,17],[3,11],[42,-39],[-21,-64]].map(([x,z])=>height(x,z,d).toFixed(3)).join(','));
    assert.ok(realmPhysics[d].gravity>0 && realmLife[d].population>0 && realmBehaviour[d].pace>0);
    const eco=createEcosystem(42,d); advanceEcosystem(eco,3,{x:0,z:22});
    assert.equal(eco.animals.length,realmLife[d].population);
    assert.ok(eco.animals.every(a=>Number.isFinite(a.x)));
  }
  assert.equal(terrain.size,dimensions.length);
});
test('features and moving platforms have reproducible physical rules',()=>{
  const press=realmFeatures('NIDAVELLIR',42)[0];
  const t=(Math.PI/2-press.phase)/.7;
  assert.ok(featureStrength(press,t)>.72);
  assert.ok(featureDamage([press],t,press.x,press.z,1)>0);
  assert.equal(featureDamage([press],t,1000,1000,1),0);
  const gust=realmFeatures('ASGARD',42)[0];
  assert.ok(featureWind([gust],(Math.PI/2-gust.phase)/.7,gust.x,gust.z)>0);
  assert.deepEqual(realmFeatures('MIDGARD',42),[]);
  for(const d of ['ASGARD','NIDAVELLIR'] as const) {
    const a=platformAt(d,0)!, b=platformAt(d,2)!;
    assert.notEqual(a.x,b.x); assert.ok(onPlatform(a,a.x,a.z,a.y+a.halfY));
  }
  assert.equal(platformAt('MIDGARD',0),null);
  assert.ok(surfaceTraction('NIFLHEIM',riverX(0,'NIFLHEIM'),0)<surfaceTraction('NIFLHEIM',-50,0));
});
