import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rigExplorer } from './rigExplorer';
import { nativeExplorer } from './nativeExplorer';
import { characterById, type CharacterId } from './characters';
import { createLocomotion, type MotionFrame } from './locomotion';

function createFallbackExplorer() {
  const root = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({color:0x29343e, metalness:.72, roughness:.34, flatShading:true});
  const plate = new THREE.MeshStandardMaterial({color:0x77756b, metalness:.68, roughness:.4, flatShading:true});
  const cloth = new THREE.MeshStandardMaterial({color:0x302435, roughness:.92});
  const glow = new THREE.MeshStandardMaterial({color:0xd4a8ff, emissive:0x9145ed, emissiveIntensity:1.8});
  const glass = new THREE.MeshStandardMaterial({color:0x123745, metalness:.8, roughness:.18, emissive:0x093343});
  function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x:number,y:number,z:number) {
    const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; parent.add(m); return m;
  }
  function joint(parent: THREE.Object3D,x:number,y:number,z:number) {
    const g=new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g;
  }
  mesh(root,new THREE.CylinderGeometry(.29,.22,.58,8),armor,0,1.27,0);
  mesh(root,new THREE.CylinderGeometry(.23,.27,.22,8),cloth,0,.91,0);
  mesh(root,new THREE.CylinderGeometry(.26,.26,.1,8),plate,0,1.02,0);
  const chest=mesh(root,new THREE.SphereGeometry(1,8,5),plate,0,1.4,-.15); chest.scale.set(.26,.24,.16);
  mesh(root,new THREE.BoxGeometry(.12,.16,.06),glow,0,1.42,-.3);
  mesh(root,new THREE.CylinderGeometry(.14,.16,.14,8),cloth,0,1.6,0);
  const head=joint(root,0,1.66,0);
  const helmet=mesh(head,new THREE.SphereGeometry(.24,10,7),armor,0,.14,0); helmet.scale.set(.91,1.12,1.04);
  const visor=mesh(head,new THREE.SphereGeometry(.21,10,5),glass,0,.16,-.13); visor.scale.set(1,.47,.6);
  mesh(head,new THREE.BoxGeometry(.055,.27,.38),plate,0,.26,0);
  mesh(root,new THREE.BoxGeometry(.42,.55,.24),armor,0,1.3,.26);
  mesh(root,new THREE.BoxGeometry(.13,.39,.05),glow,0,1.31,.395);
  for(const x of [-.25,.25]) {
    mesh(root,new THREE.CylinderGeometry(.075,.075,.44,8),plate,x,1.3,.25);
    mesh(root,new THREE.CylinderGeometry(.078,.078,.055,8),glow,x,1.45,.25);
  }
  const hood=mesh(root,new THREE.SphereGeometry(1,12,8),cloth,0,1.63,.09);
  hood.scale.set(.32,.23,.29);
  // A folded, split hem keeps the silhouette readable from the follow camera.
  const capeGeo=new THREE.PlaneGeometry(1,1,16,12);
  const capeMat=new THREE.MeshStandardMaterial({color:0x322536,roughness:.94,side:THREE.DoubleSide});
  const cape=new THREE.Mesh(capeGeo,capeMat); cape.castShadow=true; root.add(cape);
  function updateCape(time:number,speed:number) {
    const p=capeGeo.getAttribute('position');
    for(let i=0;i<p.count;i++) {
      const u=(i%17)/16, v=Math.floor(i/17)/12;
      const hem=(.09*Math.sin(u*33)+.05*Math.cos(u*57))*Math.pow(v,8);
      p.setXYZ(i,(u-.5)*(.62+v*.55),1.58-v*1.18+hem,
        .22+v*.37+Math.sin(u*28)*.035*v+Math.sin(time*3+u*7)*v*v*(.025+speed*.007));
    }
    p.needsUpdate=true; capeGeo.computeVertexNormals(); capeGeo.computeBoundingSphere();
  }
  const arms: THREE.Group[] = [], elbows: THREE.Group[] = [], hips: THREE.Group[] = [], knees: THREE.Group[] = [], feet: THREE.Group[] = [];
  for(const side of [-1,1]) {
    const arm=joint(root,side*.31,1.49,0); arms.push(arm);
    mesh(arm,new THREE.SphereGeometry(.19,8,5),plate,0,-.05,0);
    mesh(arm,new THREE.CylinderGeometry(.115,.095,.32,8),cloth,0,-.23,0);
    const elbow=joint(arm,0,-.39,0); elbows.push(elbow);
    mesh(elbow,new THREE.CylinderGeometry(.12,.085,.29,8),armor,0,-.14,0);
    mesh(elbow,new THREE.SphereGeometry(.09,8,5),cloth,0,-.32,0);
    const hip=joint(root,side*.145,.91,0); hips.push(hip);
    mesh(hip,new THREE.CylinderGeometry(.135,.11,.4,8),cloth,0,-.2,0);
    const knee=joint(hip,0,-.41,0); knees.push(knee);
    mesh(knee,new THREE.SphereGeometry(.12,8,5),plate,0,0,-.035);
    mesh(knee,new THREE.CylinderGeometry(.12,.085,.36,8),armor,0,-.2,0);
    const foot=joint(knee,0,-.41,0); feet.push(foot);
    mesh(foot,new THREE.BoxGeometry(.17,.14,.34),plate,0,-.02,-.08);
  }
  const pieces=[...root.children];
  const pelvis=joint(root,0,.91,0);
  const spine=joint(pelvis,0,.17,0);
  root.updateMatrixWorld(true);
  for(const piece of pieces) {
    if(hips.includes(piece as THREE.Group) || (piece!==cape && piece.position.y<1.1)) pelvis.attach(piece);
    else spine.attach(piece);
  }
  root.updateMatrixWorld(true);
  const locomotion=createLocomotion({pelvis,spine,head,arms,forearms:elbows,thighs:hips,shins:knees,feet});
  return { root, animate(frame:MotionFrame) {
    updateCape(frame.time,Math.hypot(frame.velocityX,frame.velocityZ));
    locomotion(frame);
  } };
}

export function createExplorer(id:CharacterId='explorer') {
  const root=new THREE.Group();
  const fallback=createFallbackExplorer();
  root.add(fallback.root);
  let rig: ReturnType<typeof rigExplorer> | undefined;
  let disposed=false;
  function release(object:THREE.Object3D) {
    const geometries=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>(), textures=new Set<THREE.Texture>();
    object.traverse(o=>{
      if(!(o instanceof THREE.Mesh)) return;
      geometries.add(o.geometry);
      for(const material of Array.isArray(o.material)?o.material:[o.material]) {
        materials.add(material);
        for(const value of Object.values(material)) if(value instanceof THREE.Texture) textures.add(value);
      }
    });
    geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose()); textures.forEach(t=>t.dispose());
  }
  const character=characterById(id);
  if(character.rig!=='classic') new GLTFLoader().load('/models/'+character.file, gltf=>{
    if(disposed) { release(gltf.scene); return; }
    try {
      rig=character.rig==='native' ? nativeExplorer(gltf.scene) : rigExplorer(gltf.scene);
      root.remove(fallback.root); release(fallback.root);
      root.add(rig.root);
    } catch(error) {
      release(gltf.scene);
      console.warn('Character preparation failed; using the default explorer.',error);
    }
  }, undefined, error=>console.warn('Character loading failed; using the default explorer.',error));
  return {root, animate(frame:MotionFrame) {
    if(rig) rig.animate(frame);
    else fallback.animate(frame);
  }, dispose() {
    disposed=true;
    // The scene disposer handles geometry and materials. Release model textures here.
    const textures=new Set<THREE.Texture>();
    const skeletons=new Set<THREE.Skeleton>();
    root.traverse(o=>{
      if(o instanceof THREE.SkinnedMesh) skeletons.add(o.skeleton);
      if(o instanceof THREE.Mesh) for(const m of Array.isArray(o.material)?o.material:[o.material])
        for(const v of Object.values(m)) if(v instanceof THREE.Texture) textures.add(v);
    });
    textures.forEach(t=>t.dispose());
    skeletons.forEach(s=>s.dispose());
  }};
}
