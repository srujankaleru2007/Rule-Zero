import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Storybook cinder beasts. Static parts are merged by material per creature.
export function cinderBeast(predator:boolean) {
  const root=new THREE.Group();
  const hide=new THREE.MeshStandardMaterial({color:predator?0x46252b:0x5b3b35,roughness:.9,flatShading:true});
  const armor=new THREE.MeshStandardMaterial({color:0x25212d,roughness:.65,metalness:.15,flatShading:true});
  const ember=new THREE.MeshStandardMaterial({color:0xff9b36,emissive:0xff3a08,emissiveIntensity:2.5});
  const parts=new Map<THREE.Material,THREE.BufferGeometry[]>();
  function add(geo:THREE.BufferGeometry,mat:THREE.Material,pos:THREE.Vector3,scale=new THREE.Vector3(1,1,1),rot=new THREE.Euler()) {
    const matrix=new THREE.Matrix4().compose(pos,new THREE.Quaternion().setFromEuler(rot),scale);
    geo.applyMatrix4(matrix);
    // Normalize attributes before merging procedural shapes.
    geo.deleteAttribute('uv');geo.deleteAttribute('normal');
    if(geo.index) {const flat=geo.toNonIndexed();geo.dispose();geo=flat;}
    geo.computeVertexNormals();
    if(!parts.has(mat)) parts.set(mat,[]);
    parts.get(mat)!.push(geo);
  }
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const ell=(p:THREE.Vector3,s:THREE.Vector3,m:THREE.Material)=>add(new THREE.IcosahedronGeometry(1,1),m,p,s);
  function taper(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,m:THREE.Material) {
    const dir=b.clone().sub(a), geo=new THREE.CylinderGeometry(r2,r1,dir.length(),5);
    const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir.clone().normalize());
    add(geo,m,a.clone().addScaledVector(dir,.5),V(1,1,1),new THREE.Euler().setFromQuaternion(q));
  }
  ell(V(0,.69,0),V(.3,.34,.63),hide);
  for(const side of [-1,1]) for(const z of [-.35,.36]) {
    taper(V(side*.19,.67,z),V(side*.27,.31,z+.07),.14,.09,hide);
    taper(V(side*.27,.31,z+.07),V(side*.29,.08,z-.02),.085,.06,armor);
    ell(V(side*.29,.07,z-.08),V(.095,.075,.17),armor);
  }
  for(let i=0;i<5;i++) {
    const z=-.37+i*.19, y=.97+Math.sin(i/4*Math.PI)*.1;
    add(new THREE.ConeGeometry(.18,.32,5),armor,V(0,y+.1,z));
    ell(V(0,y-.015,z),V(.22,.075,.19),i%2?hide:armor);
  }
  const tail=[V(0,.72,.47),V(.05,.62,.82),V(.18,.66,1.1),V(.33,.86,1.28),V(.42,1.02,1.3)];
  for(let i=1;i<tail.length;i++) taper(tail[i-1],tail[i],.13-i*.022,.11-i*.023,hide);
  ell(tail[4],V(.075,.12,.075),ember);
  for(const [mat,geos] of parts) {
    const merged=mergeGeometries(geos)!;geos.forEach(g=>g.dispose());
    const m=new THREE.Mesh(merged,mat);m.castShadow=true;root.add(m);
  }
  // Keep the head as child 1 for the existing feeding pose.
  const head=new THREE.Group();head.position.set(0,.85,-.53);
  const skull=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),armor);
  skull.scale.set(.24,.24,.3);head.add(skull);
  const muzzle=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),hide);
  muzzle.position.set(0,-.08,-.23);muzzle.scale.set(.16,.13,.23);head.add(muzzle);
  for(const side of [-1,1]) {
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.055,6,4),ember);
    eye.position.set(side*.19,.035,-.19);head.add(eye);
    const horn=new THREE.Mesh(new THREE.ConeGeometry(.08,.38,5),armor);
    horn.position.set(side*.18,.2,.03);horn.rotation.z=-side*.42;horn.rotation.x=.35;head.add(horn);
  }
  root.add(head);return root;
}
