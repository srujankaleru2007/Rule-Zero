import * as THREE from 'three';
import { height, riverX } from '../shared/terrain';
import { seededRandom } from '../shared/rivalry';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldLandmarks } from '../shared/rivalry';

// Decorative geometry only. Collision and simulation stay in the shared world.
export function createMuspelheimArt(seed:number) {
  const root=new THREE.Group(), rng=seededRandom(seed^0x4d5553);
  const basalt=new THREE.MeshStandardMaterial({color:0x24222b,roughness:.94,flatShading:true});
  const obsidian=new THREE.MeshStandardMaterial({color:0x181724,roughness:.38,metalness:.22,flatShading:true});
  const ash=new THREE.MeshStandardMaterial({color:0x494047,roughness:1,flatShading:true});
  const hot=new THREE.MeshStandardMaterial({color:0xff6a16,emissive:0xff3a05,emissiveIntensity:3,roughness:.7});
  const core=new THREE.MeshStandardMaterial({color:0xffd18a,emissive:0xff730e,emissiveIntensity:4});
  function mesh(parent:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,
    x:number,y:number,z:number,sx=1,sy=1,sz=1) {
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
    m.castShadow=mat===basalt || mat===obsidian;m.receiveShadow=true;parent.add(m);return m;
  }
  const stoneGeo=new THREE.DodecahedronGeometry(1,0);
  const columnGeo=new THREE.CylinderGeometry(.86,1,1,6);
  const spikeGeo=new THREE.ConeGeometry(1,1,5);
  const dummy=new THREE.Object3D();
  // Hexagonal basalt outcrops on the perimeter form a layered skyline.
  const columns=new THREE.InstancedMesh(columnGeo,basalt,210);
  const spikes=new THREE.InstancedMesh(spikeGeo,obsidian,115);
  let ci=0,si=0;
  for(let cluster=0;cluster<15;cluster++) {
    const angle=cluster/15*Math.PI*2+.12, radius=89+rng()*20;
    const cx=Math.cos(angle)*radius,cz=Math.sin(angle)*radius;
    for(let j=0;j<14;j++) {
      const x=cx+(rng()-.5)*12,z=cz+(rng()-.5)*12;
      const y=height(x,z,'MUSPELHEIM',seed)-1, h=3+rng()*10, r=.55+rng()*.85;
      dummy.position.set(x,y+h/2,z);dummy.rotation.set(0,rng()*6,0);
      dummy.scale.set(r,h,r);dummy.updateMatrix();columns.setMatrixAt(ci++,dummy.matrix);
      if(j%2===0) {
        dummy.position.set(x+r,y+h*.35,z);dummy.rotation.set((rng()-.5)*.5,rng()*6,(rng()-.5)*.5);
        dummy.scale.set(r*.6,h*.7,r*.6);dummy.updateMatrix();spikes.setMatrixAt(si++,dummy.matrix);
      }
    }
  }
  columns.count=ci;spikes.count=si;columns.castShadow=true;columns.receiveShadow=true;
  root.add(columns,spikes);
  // Low, nonblocking shards and ash fragments add foreground scale.
  const chips=new THREE.InstancedMesh(stoneGeo,obsidian,500);
  for(let i=0;i<500;i++) {
    const x=(rng()-.5)*195,z=(rng()-.5)*195,r=.08+rng()*.42;
    dummy.position.set(x,height(x,z,'MUSPELHEIM',seed)+r*.04,z);
    dummy.rotation.set(rng()*.3,rng()*6,rng()*.3);dummy.scale.set(r,r*.27,r*.8);
    dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix);
  }
  root.add(chips);
  // Broken arches sit beyond the playable perimeter.
  const block=new THREE.BoxGeometry(1,1,1);
  for(const [cx,cz] of [[-88,-77],[87,-85],[-105,57]]) {
    const floor=height(cx,cz,'MUSPELHEIM',seed)-1;
    const ruin=new THREE.Group();ruin.position.set(cx,floor,cz);ruin.rotation.y=rng()*.8;root.add(ruin);
    for(const side of [-1,1]) for(let k=0;k<(side===1?4:6);k++) {
      const m=mesh(ruin,block,k%3===0?ash:basalt,side*3,k*1.65+.8,0,2.1,1.55,2.5);
      m.rotation.z=(rng()-.5)*.07;
    }
    for(let k=0;k<3;k++) {
      const m=mesh(ruin,block,basalt,-3+k*1.6,10.3,0,1.7,1.6,2.4);
      m.rotation.z=(rng()-.5)*.14;
    }
  }
  // A distant, motionless basalt colossus is a landmark, not a gameplay entity.
  const giant=new THREE.Group();giant.position.set(38,-8,-140);giant.rotation.y=-.22;giant.scale.setScalar(1.35);root.add(giant);
  const facet=new THREE.IcosahedronGeometry(1,1);
  function form(x:number,y:number,z:number,a:number,b:number,c:number,mat:THREE.Material=basalt) {
    return mesh(giant,facet,mat,x,y,z,a,b,c);
  }
  function segment(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number,mat:THREE.Material) {
    const dir=b.clone().sub(a), m=mesh(giant,new THREE.CylinderGeometry(r2,r1,dir.length(),6),mat,0,0,0);
    m.position.copy(a).addScaledVector(dir,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return m;
  }
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  for(const side of [-1,1]) {
    segment(V(side*4,17,0),V(side*5,8,side),3.1,2.5,basalt);
    segment(V(side*5,8,side),V(side*6,1,side*2),2.6,2.1,obsidian);
    form(side*6,1,side*2-1,3,2,4);
  }
  form(0,18,0,6.4,4.3,3.5);form(0,24,0,9,8,4.7);
  form(0,33,0,3.7,4.4,3.3,obsidian);
  for(const side of [-1,1]) {
    form(side*8,27,0,4.5,4.1,4.5);
    for(let j=0;j<3;j++) {
      const spike=mesh(giant,spikeGeo,obsidian,side*(6+j*2.2),31-j*.8,0,1.2,4-j*.5,1.3);
      spike.rotation.z=-side*.3;
    }
    const crown=mesh(giant,spikeGeo,basalt,side*2.4,37,0,1.2,4,1.2);crown.rotation.z=-side*.35;
    form(side*1.2,33.4,2.8,.65,.32,.3,core);
  }
  segment(V(-9,26,0),V(-12,19,0),2.7,2.2,basalt);
  segment(V(-12,19,0),V(-11,14,-1),2.2,1.6,obsidian);
  segment(V(9,27,0),V(14,31,0),2.7,2.1,basalt);
  segment(V(14,31,0),V(15,37,0),2.2,1.5,obsidian);
  form(15,37,0,2,2,2);
  // Bright fissures on the statue and the tall flame-shaped monument.
  for(const [a,b] of [[V(-5,28,3.5),V(-1,24,4.8)],[V(-1,24,4.8),V(2,20,3.5)],
    [V(5,29,3.2),V(2,26,4.6)],[V(-8,27,3.8),V(-11,20,2.1)],
    [V(-5,15,3),V(-5,9,3)]]) segment(a,b,.22,.12,hot);
  const flame=mesh(giant,new THREE.ConeGeometry(2.1,20,5),hot,15,48,0,1,1,.55);
  flame.rotation.z=-.12;
  const flameCore=mesh(giant,new THREE.ConeGeometry(.9,15,4),core,15,46,-.7,1,1,.5);
  flameCore.rotation.z=-.12;
  mesh(giant,block,hot,15,38,0,6,1.1,1.4);
  // Merge the sculpture by material to keep its draw count small.
  const sculptures=new Map<THREE.Material,THREE.BufferGeometry[]>();
  for(const child of [...giant.children]) {
    if(!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    child.updateMatrix();
    let geo=child.geometry.clone().applyMatrix4(child.matrix);
    geo.deleteAttribute('uv');
    if(geo.index) {const flat=geo.toNonIndexed();geo.dispose();geo=flat;}
    const list=sculptures.get(child.material) ?? [];
    list.push(geo);sculptures.set(child.material,list);giant.remove(child);
  }
  for(const [mat,geos] of sculptures) {
    const merged=mergeGeometries(geos)!;geos.forEach(g=>g.dispose());
    const m=new THREE.Mesh(merged,mat);giant.add(m);
  }
  // Carved details on the existing landmark arches.
  const trim=new THREE.MeshStandardMaterial({color:0x37303a,roughness:.85,flatShading:true});
  for(const p of worldLandmarks) {
    const floor=height(p.x,p.z,'MUSPELHEIM',seed);
    for(const side of [-1,1]) for(let i=0;i<4;i++) {
      const m=mesh(root,block,trim,p.x+side*3.8,floor+2+i*3,p.z+1.5,2.8,.32,.8);
      m.rotation.z=side*.08;
    }
  }
  // Procedural smoke sprites share one small texture.
  const size=64,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
    const n=Math.sin(u*11+v*4)*Math.cos(v*13-u*3)*.14+Math.sin(u*21-v*15)*.06;
    const alpha=Math.max(0,1-Math.hypot(u,v)+n);
    const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*alpha*alpha);
  }
  const smokeTex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);smokeTex.needsUpdate=true;
  const smokeMat=new THREE.SpriteMaterial({map:smokeTex,color:0x33262e,transparent:true,opacity:.58,depthWrite:false});
  const smoke:THREE.Sprite[]=[];
  for(let i=0;i<22;i++) {
    const s=new THREE.Sprite(smokeMat);s.userData.phase=rng()*1;s.userData.x=(rng()-.5)*145;
    s.userData.z=-95-rng()*65;root.add(s);smoke.push(s);
  }
  function particles(count:number,color:number,size:number) {
    const geo=new THREE.BufferGeometry(), positions=new Float32Array(count*3), seeds=[];
    for(let i=0;i<count;i++) seeds.push({x:(rng()-.5)*145,z:(rng()-.5)*145,p:rng()*35});
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:.85,depthWrite:false}));
    if(color===0xff9d45) p.material.userData.bloom=true;
    p.frustumCulled=false;root.add(p);return {geo,positions,seeds};
  }
  const embers=particles(420,0xff9d45,.095), cinders=particles(300,0xaca2a6,.055);
  const lights=Array.from({length:2},()=>{
    const l=new THREE.PointLight(0xff5514,32,16,2);root.add(l);return l;
  });
  function update(t:number,player?:{x:number;z:number}) {
    smoke.forEach((s,i)=>{
      const phase=(s.userData.phase+t*.012)%1;
      s.position.set(s.userData.x+phase*23,11+phase*35,s.userData.z);
      const scale=10+phase*30;s.scale.set(scale*1.8,scale,1);
    });
    for(const [field,dir,speed] of [[embers,1,1.9],[cinders,-1,.8]] as const) {
      field.seeds.forEach((s,i)=>{
        const j=i*3, y=((s.p+dir*t*speed)%35+35)%35;
        field.positions[j]=s.x+Math.sin(t*.5+s.p)*1.5;
        field.positions[j+1]=y-2;field.positions[j+2]=s.z+Math.cos(t*.3+s.p);
      });
      field.geo.getAttribute('position').needsUpdate=true;
    }
    lights.forEach((l,i)=>{
      const z=(player?.z ?? 22)+(i?10:-5), x=riverX(z,'MUSPELHEIM',seed);
      l.position.set(x,-.8,z);l.intensity=28+Math.sin(t*2+i*3)*4;
    });
  }
  root.add(new THREE.AmbientLight(0xff6c29,.07));
  root.userData.releaseTexture=()=>smokeTex.dispose();
  update(0);return {root,update};
}
