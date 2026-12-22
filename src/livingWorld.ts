import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { rockfalls, weatherAt, fireFront } from '../shared/environment';
import { createEcosystem, advanceEcosystem, type Ecosystem } from '../shared/ecosystem';
import { height } from '../shared/terrain';
import { realmLife } from '../shared/realmLife';
import { cinderBeast } from './muspelheimCreatures';

function fernGeometry() {
  const vertices:number[]=[];
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7, x=Math.cos(a), z=Math.sin(a), sx=-z*.085, sz=x*.085;
    const mid=[x*.21,.44,z*.21], tip=[x*.44,.52+(i%2)*.12,z*.44];
    vertices.push(0,0,0,mid[0]+sx,mid[1],mid[2]+sz,...mid,
      0,0,0,...mid,mid[0]-sx,mid[1],mid[2]-sz,
      mid[0]+sx,mid[1],mid[2]+sz,...tip,...mid,
      ...mid,...tip,mid[0]-sx,mid[1],mid[2]-sz);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3)); geo.computeVertexNormals(); return geo;
}
function plantGeometry(d:Dimension) {
  if(d!=='HELHEIM' && d!=='NIDAVELLIR' && d!=='ALFHEIM' && d!=='NIFLHEIM' && d!=='MUSPELHEIM') return fernGeometry();
  if(d==='HELHEIM' || d==='NIDAVELLIR') {
    const g=new THREE.CylinderGeometry(.12,.19,.48,7);
    g.translate(0,.24,0); return g;
  }
  const g=new THREE.OctahedronGeometry(1,0);
  g.scale(.23,.55,.23); g.translate(0,.55,0); return g;
}
export function livingWorld(d:Dimension,seed:number,ecosystem?:Ecosystem) {
  const root=new THREE.Group(), obj=new THREE.Object3D();
  const eco=ecosystem ?? createEcosystem(seed,d);
  const life=realmLife[d];
  const flora=eco?.plants ?? [];
  const plantGround=flora.map(p=>height(p.x,p.z,d,seed));
  const leaves=new THREE.InstancedMesh(plantGeometry(d),
    new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85,side:THREE.DoubleSide}),flora.length);
  const caps=(d==='HELHEIM'||d==='NIDAVELLIR') ? new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,5),
    new THREE.MeshStandardMaterial({color:life.foliage,roughness:.88}),flora.length) : null;
  if(caps) root.add(caps);
  flora.forEach((p,i)=>{
    obj.position.set(p.x,height(p.x,p.z,d,seed),p.z);
    obj.rotation.set(0,i*2.4,0); obj.scale.setScalar(p.growth*1.6);
    obj.updateMatrix(); leaves.setMatrixAt(i,obj.matrix);
    leaves.setColorAt(i,new THREE.Color(p.species==='fern'?life.foliage:0xc1cc77));
  });
  root.add(leaves);
  const animals=new THREE.Group(); root.add(animals);
  const bodyMat=new THREE.MeshStandardMaterial({color:life.animal,roughness:1});
  const predatorMat=new THREE.MeshStandardMaterial({color:life.predatorColor,roughness:1});
  const bodyGeo=new THREE.SphereGeometry(1,10,7);
  const models=eco ? eco.animals.map((animal)=>{
    if(d==='MUSPELHEIM') {
      const beast=cinderBeast(animal.species==='stalker');
      // The shared animation expects the head at child 1.
      if(beast.children.length>2) {
        const head=beast.children[beast.children.length-1];
        beast.children.splice(beast.children.length-1,1);beast.children.splice(1,0,head);
      }
      if(animal.species==='stalker') beast.scale.setScalar(1.25);
      animals.add(beast);return beast;
    }
    const g=new THREE.Group();
    const mat=animal.species==='stalker' ? predatorMat : bodyMat;
    const body=new THREE.Mesh(bodyGeo,mat); body.scale.set(.28,.32,.57); body.position.y=.66; g.add(body);
    const head=new THREE.Mesh(bodyGeo,mat); head.scale.set(.22,.25,.25); head.position.set(0,.85,-.48); g.add(head);
    for(const x of [-.17,.17]) for(const z of [-.32,.32]) {
      const leg=new THREE.Mesh(bodyGeo,mat); leg.scale.set(.075,.34,.075); leg.position.set(x,.32,z); g.add(leg);
    }
    if(animal.species==='stalker') g.scale.setScalar(1.25);
    if(d==='JOTUNHEIM') g.scale.multiplyScalar(2.2);
    if(d==='MIDGARD' && animal.species==='stalker') g.scale.setScalar(.7);
    if(animal.species==='grazer' && (d==='MIDGARD'||d==='VANAHEIM'||d==='ASGARD')) {
      for(const side of [-1,1]) {
        const horn=new THREE.Mesh(new THREE.ConeGeometry(.045,.36,5),mat);
        horn.position.set(side*.14,1.12,-.48); horn.rotation.z=-side*.35; g.add(horn);
      }
    }
    if(d==='ALFHEIM' || d==='NIFLHEIM' || d==='JOTUNHEIM' || d==='NIDAVELLIR') {
      const crestGeo=d==='NIDAVELLIR' ? new THREE.BoxGeometry(.34,.12,.3) : new THREE.ConeGeometry(.12,.42,5);
      for(let i=0;i<3;i++) {
        const crest=new THREE.Mesh(crestGeo,mat); crest.position.set(0,.94,-.22+i*.27); g.add(crest);
      }
    }
    if(d==='ASGARD') for(const side of [-1,1]) {
      const fin=new THREE.Mesh(new THREE.SphereGeometry(1,7,4),mat);
      fin.scale.set(.36,.07,.3); fin.position.set(side*.4,.82,.12); fin.rotation.z=side*.35; g.add(fin);
    }
    animals.add(g); return g;
  }) : [];
  const rainGeo=new THREE.BufferGeometry();
  const rainPositions=new Float32Array((d==='VANAHEIM'||d==='NIFLHEIM'||d==='JOTUNHEIM'||d==='MIDGARD') ? 500*6 : 0);
  const rainSeeds=Array.from({length:rainPositions.length/6},(_,i)=>{
    const a=Math.sin(i*127.1+seed)*43758.5453, b=Math.sin(i*311.7+seed)*23421.631;
    return [(a-Math.floor(a))*160-80,(b-Math.floor(b))*160-80,(i*7.13)%24];
  });
  rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
  const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:d==='NIFLHEIM'?0xdcecff:0xa4cbd1,transparent:true,opacity:.38,depthWrite:false}));
  rain.frustumCulled=false; root.add(rain);
  let lastEcoTick=-1;
  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({color:0x584641,roughness:1}),5);
  root.add(rocks);
  const fire=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({color:0xff872a,emissive:0xff3908,emissiveIntensity:1.8}),4);
  root.add(fire);
  function update(t:number,player?:{x:number;z:number}) {
    const list=rockfalls(d,t,seed); rocks.count=list.length;
    list.forEach((r,i)=>{
      obj.position.set(r.x,r.altitude,r.z); obj.rotation.set(t*.7,i+t*.4,0);
      obj.scale.setScalar(r.radius); obj.updateMatrix(); rocks.setMatrixAt(i,obj.matrix);
    });
    rocks.instanceMatrix.needsUpdate=true; rocks.frustumCulled=false;
    const flames=fireFront(d,t,seed); fire.count=flames.length;
    flames.forEach((f,i)=>{
      obj.position.set(f.x,height(f.x,f.z,d,seed)+.25,f.z);
      obj.rotation.set(0,t,0); obj.scale.set(f.radius,.18,f.radius);
      obj.updateMatrix(); fire.setMatrixAt(i,obj.matrix);
    });
    fire.instanceMatrix.needsUpdate=true; fire.frustumCulled=false;
    if(eco && Math.floor(t)!==lastEcoTick) {
    lastEcoTick=Math.floor(t); advanceEcosystem(eco,t,player);
    eco.plants.forEach((p,i)=>{
      obj.position.set(p.x,plantGround[i],p.z);
      obj.rotation.set(0,i*2.4,0); obj.scale.setScalar(p.growth*1.6);
      obj.updateMatrix(); leaves.setMatrixAt(i,obj.matrix);
      if(caps) {
        obj.position.y+=p.growth*1.6*.48; obj.scale.set(p.growth*.55,p.growth*.23,p.growth*.55);
        obj.updateMatrix(); caps.setMatrixAt(i,obj.matrix);
      }
    });
    leaves.instanceMatrix.needsUpdate=true;
    if(caps) caps.instanceMatrix.needsUpdate=true;
    }
    eco?.animals.forEach((a,i)=>{
      const g=models[i], px=a.previousX ?? a.x, pz=a.previousZ ?? a.z, blend=Math.min(1,Math.max(0,t-Math.floor(t)));
      const x=px+(a.x-px)*blend,z=pz+(a.z-pz)*blend;
      g.visible=a.state!=='dead' && (!player || Math.hypot(x-player.x,z-player.z)<65);
      if(!g.visible) return;
      g.position.set(x,height(x,z,d,seed),z);
      g.rotation.y=-a.heading; g.children[1].position.y=a.state==='feed' ? .48 : .85;
    });
    const weather=weatherAt(d,t,seed);
    rain.visible=weather.precipitation>.28;
    if(rain.visible) {
      const snow=d==='NIFLHEIM';
      rainSeeds.forEach(([x,z,phase],i)=>{
        const y=((phase-t*(snow?3:17))%24+24)%24;
        const xx=x+(snow?Math.sin(t+phase)*.6:0);
        const j=i*6; rainPositions.set([xx,y,z,xx+(snow ? .03 : -.12),y+(snow ? .08 : .65),z],j);
      });
      rainGeo.attributes.position.needsUpdate=true;
    }
    return weather;
  }
  update(0);
  return {root,update};
}
