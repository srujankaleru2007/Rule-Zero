import * as THREE from 'three';
import { createLocomotion } from './locomotion';

export function nativeExplorer(scene:THREE.Group) {
  scene.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(scene), size=box.getSize(new THREE.Vector3());
  if(!Number.isFinite(size.y) || size.y<=0) throw new Error('Invalid character bounds');
  const center=box.getCenter(new THREE.Vector3());
  const centered=new THREE.Group();
  centered.position.set(-center.x,-box.min.y,-center.z); centered.add(scene);
  const root=new THREE.Group();
  root.rotation.y=size.z>size.x*1.25 ? Math.PI/2 : Math.PI;
  root.scale.setScalar(1.8/size.y); root.add(centered); root.updateMatrixWorld(true);
  const bones:THREE.Bone[]=[];
  root.traverse(o=>{
    if(o instanceof THREE.Bone) bones.push(o);
    if(o instanceof THREE.Mesh) {o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false;}
  });
  const name=(b:THREE.Bone)=>b.name.toLowerCase().replace(/mixamorig[:_]?/g,'').replace(/[^a-z]/g,'');
  const y=(b:THREE.Bone)=>b.getWorldPosition(new THREE.Vector3()).y;
  const x=(b:THREE.Bone)=>b.getWorldPosition(new THREE.Vector3()).x;
  const pair=(pattern:RegExp)=>bones.filter(b=>pattern.test(name(b)) && !name(b).includes('twist'))
    .sort((a,b)=>x(a)-x(b));
  const arms=pair(/leftarm$|rightarm$|armupper|upperarm/);
  const forearms=pair(/forearm|armlower|lowerarm/);
  const thighs=pair(/upleg|upperleg|legupper|thigh/);
  const shins=pair(/leftleg$|rightleg$|leglower|lowerleg|calf|shin/);
  const feet=pair(/leftfoot|rightfoot|ankle/);
  if([arms,forearms,thighs,shins,feet].some(p=>p.length!==2)) throw new Error('Humanoid joints could not be mapped');
  const spine=bones.filter(b=>/^spine/.test(name(b))).sort((a,b)=>y(a)-y(b))[0];
  const pelvis=bones.find(b=>name(b)==='hips' || /^pelvis/.test(name(b)));
  const head=bones.find(b=>/^head\d*$/.test(b.name.toLowerCase()) || name(b)==='head');
  return {root,animate:createLocomotion({pelvis,spine,head,arms,forearms,thighs,shins,feet})};
}
