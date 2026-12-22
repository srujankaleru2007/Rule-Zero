import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceExtraction, idleExtraction, extractionRules, emptyRecords, recordRun, type RunResult } from '../shared/solo.js';

const valid={dt:1,inRange:true,held:true,damaged:false,shifted:false,energy:2};
test('extraction requires energy and uninterrupted activation',()=>{
  assert.equal(advanceExtraction(idleExtraction,{...valid,energy:0}).progress,0);
  const charging=advanceExtraction(idleExtraction,valid);
  assert.equal(charging.status,'charging');
  for(const interruption of [{inRange:false},{held:false},{damaged:true},{shifted:true}]) {
    const reset=advanceExtraction(charging,{...valid,...interruption});
    assert.equal(reset.progress,0); assert.equal(reset.status,'interrupted');
  }
  let state=idleExtraction;
  for(let i=0;i<extractionRules.holdSeconds;i++) state=advanceExtraction(state,valid);
  assert.equal(state.status,'complete');
  assert.deepEqual(advanceExtraction(state,{...valid,held:false}),state);
});
test('records bank successful energy once and retain failure records',()=>{
  const run:RunResult={runId:'a',outcome:'extracted',extractedEnergy:4,carriedEnergy:4,discoveries:1,survivalSeconds:30,score:480};
  const first=recordRun(emptyRecords,run);
  assert.equal(first.extractions,1); assert.equal(first.bestExtractedEnergy,4);
  assert.deepEqual(recordRun(first,run),first);
  const failed=recordRun(first,{...run,runId:'b',outcome:'defeated',extractedEnergy:0,score:80});
  assert.equal(failed.runs,2); assert.equal(failed.extractions,1); assert.equal(failed.bestExtractedEnergy,4);
});
