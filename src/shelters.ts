import * as THREE from 'three';
import { shelters, standingRules, shelterPhase } from '../shared/rivalry';
import type { Dimension } from '../shared/contracts';
import { height } from './world';

export function createShelters() {
  const root=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({color:0x72d9b8,emissive:0x218d73,emissiveIntensity:1.4,side:THREE.DoubleSide});
  const rings:THREE.BufferGeometry[]=[];
  for(const s of shelters) {
    const geometry=new THREE.RingGeometry(standingRules.shelterRadius-.16,standingRules.shelterRadius,48);
    geometry.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geometry,material); mesh.position.set(s.x,0,s.z);
    root.add(mesh); rings.push(geometry);
  }
  function update(d:Dimension,seed=0) {
    rings.forEach((g,i)=>{
      const p=g.getAttribute('position'), s=shelters[i];
      for(let j=0;j<p.count;j++) p.setY(j,height(s.x+p.getX(j),s.z+p.getZ(j),d,seed)+.3);
      p.needsUpdate=true; g.computeVertexNormals(); g.computeBoundingSphere();
    });
  }
  function setPhase(seconds:number) {
    root.children.forEach((child,i)=>{ child.visible=i%2===shelterPhase(seconds)%2; });
  }
  return {root,update,setPhase};
}
