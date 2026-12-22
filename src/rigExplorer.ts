import * as THREE from 'three';
import { createLocomotion } from './locomotion';

// The supplied asset has no skin. Build a lightweight, approximate humanoid rig
// in the model's normalized space so the existing movement can drive it.
export function rigExplorer(scene:THREE.Group) {
  scene.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(scene);
  const size=box.getSize(new THREE.Vector3());
  if(!Number.isFinite(size.y) || size.y<=0) throw new Error('Invalid character bounds');
  const center=box.getCenter(new THREE.Vector3());
  const scale=1.8/size.y;
  const normalize=new THREE.Matrix4().makeTranslation(0,-box.min.y*scale,0)
    .multiply(new THREE.Matrix4().makeScale(scale,scale,scale))
    .multiply(new THREE.Matrix4().makeRotationY(size.z>size.x*1.25 ? Math.PI/2 : Math.PI))
    .multiply(new THREE.Matrix4().makeTranslation(-center.x,0,-center.z));
  const root=new THREE.Group();
  const bones:THREE.Bone[]=[];
  const segments:{a:THREE.Vector3;b:THREE.Vector3}[]=[];
  function bone(name:string, parent:number, a:number[], b:number[]) {
    const joint=new THREE.Bone();
    joint.name=name;
    const start=new THREE.Vector3(...a as [number,number,number]);
    const end=new THREE.Vector3(...b as [number,number,number]);
    if(parent<0) {joint.position.copy(start); root.add(joint);}
    else {joint.position.copy(start).sub(segments[parent].a); bones[parent].add(joint);}
    bones.push(joint); segments.push({a:start,b:end});
    return bones.length-1;
  }
  const pelvis=bone('Pelvis',-1,[0,.88,0],[0,1.08,0]);
  const spine=bone('Spine',pelvis,[0,1.08,0],[0,1.49,0]);
  const head=bone('Head',spine,[0,1.49,0],[0,1.79,0]);
  const arms:number[]=[], elbows:number[]=[], hips:number[]=[], knees:number[]=[], feet:number[]=[];
  for(const side of [-1,1]) {
    const arm=bone('Arm',spine,[side*.23,1.4,0],[side*.49,1.4,0]); arms.push(arm);
    const elbow=bone('Forearm',arm,[side*.49,1.4,0],[side*.76,1.4,0]); elbows.push(elbow);
    const hip=bone('Thigh',pelvis,[side*.12,.88,0],[side*.12,.48,0]); hips.push(hip);
    bone('Shin',hip,[side*.12,.48,0],[side*.12,.12,0]); knees.push(bones.length-1);
    feet.push(bone('Foot',bones.length-1,[side*.12,.12,0],[side*.12,.04,-.16]));
  }
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones);
  const v=new THREE.Vector3(), delta=new THREE.Vector3(), axis=new THREE.Vector3();
  const distances=new Float32Array(bones.length);
  const meshes:THREE.SkinnedMesh[]=[];
  scene.traverse(object=>{
    if(!(object instanceof THREE.Mesh)) return;
    const geometry=object.geometry.clone();
    geometry.applyMatrix4(normalize.clone().multiply(object.matrixWorld));
    const position=geometry.getAttribute('position');
    const indices=new Uint16Array(position.count*4), weights=new Float32Array(position.count*4);
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i);
      for(let j=0;j<segments.length;j++) {
        const {a,b}=segments[j];
        axis.subVectors(b,a);
        const t=THREE.MathUtils.clamp(delta.subVectors(v,a).dot(axis)/axis.lengthSq(),0,1);
        distances[j]=delta.copy(a).addScaledVector(axis,t).distanceToSquared(v)+.004;
      }
      // Keep the four closest joints and normalize their inverse-distance weights.
      const best=[-1,-1,-1,-1];
      for(let j=0;j<distances.length;j++) {
        for(let k=0;k<4;k++) if(best[k]<0 || distances[j]<distances[best[k]]) {
          for(let l=3;l>k;l--) best[l]=best[l-1];
          best[k]=j; break;
        }
      }
      let total=0;
      for(let k=0;k<4;k++) {const w=1/(distances[best[k]]**2); indices[i*4+k]=best[k]; weights[i*4+k]=w; total+=w;}
      for(let k=0;k<4;k++) weights[i*4+k]/=total;
    }
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const mesh=new THREE.SkinnedMesh(geometry,object.material);
    mesh.castShadow=true; mesh.receiveShadow=true; mesh.frustumCulled=false;
    root.add(mesh); meshes.push(mesh);
  });
  root.updateMatrixWorld(true);
  for(const mesh of meshes) mesh.bind(skeleton);
  // The cloned geometry and original materials now belong to the rig.
  scene.traverse(object=>{if(object instanceof THREE.Mesh) object.geometry.dispose();});
  const animate=createLocomotion({pelvis:bones[pelvis],spine:bones[spine],head:bones[head],arms:arms.map(i=>bones[i]),
    forearms:elbows.map(i=>bones[i]),thighs:hips.map(i=>bones[i]),shins:knees.map(i=>bones[i]),feet:feet.map(i=>bones[i])});
  return {root,animate};
}
