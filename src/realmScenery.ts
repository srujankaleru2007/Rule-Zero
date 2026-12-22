import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { realmFeatures, featureStrength } from '../shared/realmEvents';
import { height } from '../shared/terrain';
import { solidLayout } from '../shared/geography';
import { platformAt } from '../shared/platforms';

export function realmScenery(d:Dimension,seed:number) {
  const root=new THREE.Group(), animated:((t:number)=>void)[]=[];
  const metal=new THREE.MeshStandardMaterial({color:0x77634c,metalness:.55,roughness:.65});
  const stone=new THREE.MeshStandardMaterial({color:0x536760,roughness:.94});
  const glow=new THREE.MeshStandardMaterial({color:d==='HELHEIM'?0x79c9b6:0xd9c583,
    emissive:d==='HELHEIM'?0x285e52:0x644a1c,emissiveIntensity:1.2});
  const platform=platformAt(d,0,seed);
  if(platform) {
    const deck=new THREE.Mesh(new THREE.BoxGeometry(platform.halfX*2,platform.halfY*2,platform.halfZ*2),d==='ASGARD'?stone:metal);
    deck.castShadow=true; deck.receiveShadow=true; root.add(deck);
    if(d==='ASGARD') {
      const halo=new THREE.Mesh(new THREE.TorusGeometry(1.1,.06,6,32),glow);
      halo.rotation.x=Math.PI/2; root.add(halo);
      animated.push(t=>{const p=platformAt(d,t,seed)!;halo.position.set(p.x,p.y-.4,p.z);});
    }
    animated.push(t=>{const p=platformAt(d,t,seed)!; deck.position.set(p.x,p.y,p.z);});
  }
  for(const f of realmFeatures(d,seed)) {
    const g=new THREE.Group(); g.position.set(f.x,height(f.x,f.z,d,seed)+.12,f.z); root.add(g);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(f.radius,.075,5,48),glow);
    ring.rotation.x=Math.PI/2; g.add(ring);
    const rotor=new THREE.Group(); g.add(rotor);
    if(f.kind==='press') {
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,.38,12),metal); rotor.add(hub);
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(f.radius*.74,.18,6,32),metal);
      wheel.rotation.x=Math.PI/2; rotor.add(wheel);
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6;
        const tooth=new THREE.Mesh(new THREE.BoxGeometry(.3,.32,.8),metal);
        tooth.position.set(Math.sin(a)*f.radius*.85,0,Math.cos(a)*f.radius*.85); tooth.rotation.y=a; rotor.add(tooth);
      }
    } else if(f.kind==='prism' || f.kind==='mist') {
      const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),glow);
      crystal.position.y=1.7; crystal.scale.set(.5,1.8,.5); rotor.add(crystal);
      if(f.kind==='prism') {
        // The displaced transparent arch is an illusion. The solid ground ring marks the real location.
        const illusion=new THREE.Mesh(new THREE.TorusGeometry(2,.12,6,32,Math.PI),
          new THREE.MeshStandardMaterial({color:0xb4aaff,emissive:0x423878,transparent:true,opacity:.28,depthWrite:false}));
        illusion.position.set(3.5,1.8,1.5); g.add(illusion);
      }
    } else {
      const marker=new THREE.Mesh(new THREE.DodecahedronGeometry(.65,0),stone);
      marker.position.y=.5; rotor.add(marker);
    }
    animated.push(t=>{
      const s=featureStrength(f,t);
      ring.scale.setScalar(.94+s*.06); rotor.rotation.y=t*(f.kind==='press'?1.6:.35);
      if(f.kind==='press') rotor.position.y=.15+s*.55;
    });
  }
  if(d==='MIDGARD') {
    const roofMat=new THREE.MeshStandardMaterial({color:0x674c40,roughness:1});
    for(const s of solidLayout(seed,d).filter(s=>s.shape==='building')) {
      const roof=new THREE.Mesh(new THREE.ConeGeometry(1,1,4),roofMat);
      roof.rotation.y=Math.PI/4; roof.scale.set(s.rx*Math.SQRT2,1.6,s.rz*Math.SQRT2);
      roof.position.set(s.x,height(s.x,s.z,d,seed)+s.offset+s.height+.75,s.z); roof.castShadow=true; root.add(roof);
    }
  }
  if(d==='HELHEIM') {
    // Bare branches distinguish the dead woodland from the living canopy.
    const branches=new THREE.InstancedMesh(new THREE.CylinderGeometry(.06,.16,1,5),stone,120);
    const obj=new THREE.Object3D(); let i=0;
    for(const s of solidLayout(seed,d).filter(s=>s.shape==='trunk')) for(let j=0;j<3 && i<120;j++) {
      const a=s.angle+j*2.1;
      obj.position.set(s.x+Math.cos(a)*.7,height(s.x,s.z,d,seed)+s.height*.72,s.z+Math.sin(a)*.7);
      obj.rotation.set(Math.sin(a)*.8,a,Math.cos(a)*.8); obj.scale.set(1,2.4,1); obj.updateMatrix(); branches.setMatrixAt(i++,obj.matrix);
    }
    branches.count=i; root.add(branches);
  }
  return {root,update(t:number){for(const fn of animated) fn(t);}};
}
