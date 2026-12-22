import * as THREE from 'three';
import { extractionRules } from '../shared/solo';
import type { Dimension } from '../shared/contracts';
import { height } from './world';

export function createExtractionBeacon() {
  const root=new THREE.Group();
  const glow=new THREE.MeshStandardMaterial({color:0x7ef9e1,emissive:0x22bba5,emissiveIntensity:2});
  const metal=new THREE.MeshStandardMaterial({color:0x364a50,metalness:.7,roughness:.38});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.13,.5,22,10,1,true),
    new THREE.MeshBasicMaterial({color:0x6df5db,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}));
  beam.position.y=11; root.add(beam);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(extractionRules.radius,.075,6,48),glow);
  ring.rotation.x=Math.PI/2; ring.position.y=.22; root.add(ring);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1,1.3,.38,8),metal);
  base.position.y=.12; root.add(base);
  const core=new THREE.Mesh(new THREE.OctahedronGeometry(.48),glow);
  core.position.y=1.15; root.add(core);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.27,1.2,5),metal);
    p.position.set(Math.cos(a)*2.6,.55,Math.sin(a)*2.6); root.add(p);
    const tip=new THREE.Mesh(new THREE.OctahedronGeometry(.18),glow);
    tip.position.copy(p.position); tip.position.y=1.2; root.add(tip);
  }
  function update(d:Dimension,time:number,seed=0) {
    root.position.set(extractionRules.x,height(extractionRules.x,extractionRules.z,d,seed)+.18,extractionRules.z);
    core.rotation.y=time; core.position.y=1.15+Math.sin(time*2)*.12;
  }
  return {root,update};
}
