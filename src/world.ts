import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { addScenery } from './scenery';
import { worldLandmarks, worldHazards, seededRandom } from '../shared/rivalry';
import { riverX, riverDistance, waterLevel, solidLayout, type Solid } from '../shared/geography';
import { createRiver } from './river';
import { terrainMaterial } from './terrainMaterial';
import { visuals } from './dimensionVisuals';
import { stoneMaterial } from './stoneMaterial';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { livingWorld } from './livingWorld';
import { realmScenery } from './realmScenery';
import type { Ecosystem } from '../shared/ecosystem';
import { height, terrainExtent, terrainSegments } from '../shared/terrain';
import { realmConfigs } from './realmConfig';
import { createMuspelheimArt } from './muspelheimArt';
export { height } from '../shared/terrain';

export const EXTENT=terrainExtent;
export const landmarks=worldLandmarks;
export const hazards=worldHazards;
export const random=seededRandom;
export function solidGeometry(shape:Solid['shape']) {
  if(shape==='rock') {
    const rock=new THREE.DodecahedronGeometry(1,1);
    const p=rock.getAttribute('position');
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const erosion=1+.13*Math.sin(x*8+y*5)*Math.cos(z*7-y*3)+.065*Math.sin(z*15+x*11);
      p.setXYZ(i,x*erosion,y*erosion,z*erosion);
    }
    rock.deleteAttribute('normal'); rock.deleteAttribute('uv');
    const smooth=mergeVertices(rock);
    smooth.computeVertexNormals(); rock.dispose(); return smooth;
  }
  if(shape==='spire') return new THREE.ConeGeometry(1,1,5);
  if(shape==='pillar') return new THREE.CylinderGeometry(.78,1,1,6);
  if(shape==='trunk') return new THREE.CylinderGeometry(.7,1,1,7);
  return new THREE.BoxGeometry(1,1,1);
}
export function solidMatrix(s:Solid,d:Dimension,seed=0) {
  const obj=new THREE.Object3D();
  obj.position.set(s.x,height(s.x,s.z,d,seed)+s.offset+s.height/2,s.z);
  obj.rotation.y=s.angle;
  const box=s.shape==='beam' || s.shape==='building';
  obj.scale.set(box ? s.rx*2 : s.rx,
    s.shape==='rock' ? s.height/2 : s.height,box ? s.rz*2 : s.rz);
  obj.updateMatrix(); return obj.matrix;
}
function terrainBuilder(d:Dimension,seed:number) {
  const terrain=new THREE.PlaneGeometry(EXTENT*2,EXTENT*2,terrainSegments,terrainSegments);
  terrain.rotateX(-Math.PI/2);
  const pos=terrain.attributes.position, colors=new Float32Array(pos.count*3), rng=random(seed);
  const low=new THREE.Color(realmConfigs[d].ground.low), high=new THREE.Color(realmConfigs[d].ground.high), c=new THREE.Color();
  function fill(start:number,end:number) {
  for(let i=start;i<Math.min(end,pos.count);i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=height(x,z,d,seed); pos.setY(i,y);
    c.copy(low).lerp(high,THREE.MathUtils.clamp(.42+y*.09+rng()*.15,0,1));
    colors.set([c.r,c.g,c.b],i*3);
  }
  }
  function finish() {
    terrain.setAttribute('color',new THREE.BufferAttribute(colors,3)); terrain.computeVertexNormals();
    return terrain;
  }
  return {count:pos.count,fill,finish,dispose:()=>terrain.dispose()};
}
function terrainChunks(terrain:THREE.PlaneGeometry,material:THREE.Material) {
  const chunks=new THREE.Group(), side=225, stride=56;
  for(let cz=0;cz<4;cz++) for(let cx=0;cx<4;cx++) {
    const g=new THREE.BufferGeometry(), indices:number[]=[];
    for(const name of ['position','normal','color','uv']) {
      const src=terrain.getAttribute(name), data=new Float32Array((stride+1)**2*src.itemSize);
      for(let z=0;z<=stride;z++) for(let x=0;x<=stride;x++) {
        const source=((cz*stride+z)*side+cx*stride+x)*src.itemSize;
        const dest=(z*(stride+1)+x)*src.itemSize;
        for(let k=0;k<src.itemSize;k++) data[dest+k]=src.array[source+k];
      }
      g.setAttribute(name,new THREE.BufferAttribute(data,src.itemSize));
    }
    for(let z=0;z<stride;z++) for(let x=0;x<stride;x++) {
      const a=z*(stride+1)+x,b=a+stride+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
    g.setIndex(indices); g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,material); mesh.receiveShadow=true; chunks.add(mesh);
  }
  return chunks;
}
export function createWorld(d:Dimension,seed:number,ecosystem?:Ecosystem,prepared?:THREE.PlaneGeometry) {
  const v=visuals[d], group=new THREE.Group();
  let terrain=prepared;
  if(!terrain) {
    const builder=terrainBuilder(d,seed); builder.fill(0,builder.count); terrain=builder.finish();
  }
  const fire=d==='MUSPELHEIM';
  const material=terrainMaterial(d);
  // Retain the full mesh for Rapier. Render bounded chunks for frustum culling.
  const ground=new THREE.Mesh(terrain,material);
  ground.visible=false; group.add(ground,terrainChunks(terrain,material));
  const materials={
    rock:stoneMaterial(realmConfigs[d].ground.rock,d),
    spire:new THREE.MeshStandardMaterial({color:v.accent,emissive:v.accent,emissiveIntensity:d==='VOID'?.3:.08,roughness:.32,metalness:.25,flatShading:true}),
    pillar:new THREE.MeshStandardMaterial({color:v.rock,roughness:.79,flatShading:true}),
    beam:new THREE.MeshStandardMaterial({color:v.high,roughness:.8,flatShading:true}),
    trunk:new THREE.MeshStandardMaterial({color:0x62503e,roughness:1,flatShading:true}),
    building:new THREE.MeshStandardMaterial({color:0xa28b70,roughness:1})
  };
  const solids=solidLayout(seed,d);
  for(const shape of ['rock','spire','pillar','beam','trunk','building'] as const) {
    const entries=solids.filter(s=>s.shape===shape);
    if(!entries.length) continue;
    const instances=new THREE.InstancedMesh(solidGeometry(shape),materials[shape],entries.length);
    entries.forEach((s,i)=>instances.setMatrixAt(i,solidMatrix(s,d,seed)));
    instances.instanceMatrix.needsUpdate=true; instances.castShadow=true; instances.receiveShadow=true; group.add(instances);
  }
  const river=createRiver(d,seed);
  group.add(river.mesh); group.userData.updateRiver=river.update;
  addScenery(group,d,seed,(x,z,dim)=>height(x,z,dim,seed),z=>riverX(z,d,seed));
  const living=livingWorld(d,seed,ecosystem);
  group.add(living.root); group.userData.updateLiving=living.update;
  const features=realmScenery(d,seed); group.add(features.root); group.userData.updateFeatures=features.update;
  if(fire) {
    const art=createMuspelheimArt(seed);
    group.add(art.root);group.userData.updateMuspelheim=art.update;
  }
  return group;
}
// Yield between batches so the current realm can keep rendering during preparation.
export async function prepareWorld(d:Dimension,seed:number,ecosystem:Ecosystem,cancelled:()=>boolean) {
  const builder=terrainBuilder(d,seed);
  try {
    for(let i=0;i<builder.count;i+=4096) {
      if(cancelled()) {builder.dispose(); return null;}
      builder.fill(i,i+4096);
      await new Promise<void>(resolve=>setTimeout(resolve,0));
    }
    if(cancelled()) {builder.dispose(); return null;}
    return createWorld(d,seed,ecosystem,builder.finish());
  } catch(error) {builder.dispose(); throw error;}
}
export function disposeGroup(group:THREE.Object3D) {
  const geometries=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>();
  group.traverse(o=>{
    o.userData.releaseTexture?.();
    if(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) {
      geometries.add(o.geometry);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m=>materials.add(m));
    }
      if(o instanceof THREE.Sprite) materials.add(o.material);
  });
  geometries.forEach(g=>g.dispose()); materials.forEach(m=>m.dispose());
}
