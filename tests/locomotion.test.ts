import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLocomotion } from '../src/locomotion';
import { characters, characterById } from '../src/characters';

function humanoid() {
  const root=new THREE.Group(), spine=new THREE.Group();
  root.add(spine);
  const arms:THREE.Group[]=[],forearms:THREE.Group[]=[],thighs:THREE.Group[]=[],shins:THREE.Group[]=[],feet:THREE.Group[]=[];
  for(const side of [-1,1]) {
    const arm=new THREE.Group(); arm.position.set(side*.2,1.4,0); spine.add(arm); arms.push(arm);
    const fore=new THREE.Group(); fore.position.x=side*.25; arm.add(fore); forearms.push(fore);
    const thigh=new THREE.Group(); thigh.position.set(side*.12,.9,0); root.add(thigh); thighs.push(thigh);
    const shin=new THREE.Group(); shin.position.y=-.4; thigh.add(shin); shins.push(shin);
    const foot=new THREE.Group(); foot.position.y=-.38; shin.add(foot); feet.push(foot);
  }
  root.updateMatrixWorld(true);
  return {spine,arms,forearms,thighs,shins,feet};
}
test('locomotion responds to slopes and produces finite moving poses',()=>{
  const flat=humanoid(), slope=humanoid();
  const a=createLocomotion(flat), b=createLocomotion(slope);
  for(let i=1;i<=60;i++) {
    const frame={time:i/60,velocityX:0,velocityZ:-5,grounded:true};
    a({...frame,ground:()=>0});
    b({...frame,ground:(x:number,z:number)=>x*.15-z*.3});
  }
  assert.ok(flat.spine.quaternion.angleTo(slope.spine.quaternion)>.04);
  for(const node of [...slope.thighs,...slope.shins,...slope.feet])
    assert.ok(node.quaternion.toArray().every(Number.isFinite));
  assert.ok(slope.thighs[0].quaternion.angleTo(slope.thighs[1].quaternion)>.01);
});
test('character selection has unique IDs and a safe default',()=>{
  assert.equal(new Set(characters.map(c=>c.id)).size,characters.length);
  assert.equal(characterById('unknown').id,'explorer');
});
