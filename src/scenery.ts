import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { solidLayout } from '../shared/geography';
import { forestTrailDistance } from '../shared/terrain';
import { visuals } from './dimensionVisuals';

export function addScenery(group:THREE.Group,d:Dimension,seed:number,height:(x:number,z:number,d:Dimension)=>number,riverX:(z:number)=>number) {
  const fire=d==='MUSPELHEIM';
  let state=(seed^0x39ac52)>>>0;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const v=visuals[d];
  const rock=new THREE.MeshStandardMaterial({color:v.rock,roughness:.9,flatShading:false});
  const mountainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:fire});
  const mountainLow=new THREE.Color(v.rock), mountainHigh=new THREE.Color(v.high);
  const glow=new THREE.MeshStandardMaterial({color:v.accent,emissive:v.accent,emissiveIntensity:1.2});
  // Irregular radial mountain meshes sit beyond the playable boundary.
  for(let i=0;i<24;i++) {
    const a=i*Math.PI*2/24, radius=155+rand()*35;
    const cx=Math.cos(a)*radius,cz=Math.sin(a)*radius;
    const h=25+rand()*38, width=18+rand()*24, verts:number[]=[],idx:number[]=[],colors:number[]=[];
    const rings=15, sides=36, phase=rand()*6, stretch=.6+rand()*.5, lean=(rand()-.5)*width*.8;
    for(let r=0;r<=rings;r++) {
      const t=r/rings;
      for(let j=0;j<sides;j++) {
        const b=j/sides*Math.PI*2;
        const ridge=.79+.22*Math.sin(b*3+phase)+.16*Math.sin(b*7-phase)+.08*Math.sin(b*13+t*5)
          +(fire?.13*Math.sin(b*17+t*14):0);
    const profile=d==='ALFHEIM' ? .5 : d==='NIDAVELLIR' ? .32 : d==='JOTUNHEIM' ? .46 : .72;
        const rad=width*Math.pow(1-t,profile)*ridge+.35;
        const y=-8+h*t+(Math.sin(b*4+phase)+Math.sin(b*11-phase)*.4)*4*Math.sin(t*Math.PI)
          +(fire?Math.sin(b*5+phase)*3*t*t:0);
        verts.push(cx+Math.cos(b)*rad+t*lean,y,cz+Math.sin(b)*rad*stretch);
        const color=mountainLow.clone().lerp(mountainHigh,Math.max(0,Math.min(1,t*.65+.1*Math.sin(b*7+phase+t*9))));
        colors.push(color.r,color.g,color.b);
        if(r>0) {
          const n=r*sides+j, next=r*sides+(j+1)%sides;
          idx.push(n-sides,n,next,n-sides,next,next-sides);
        }
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
    const mountain=new THREE.Mesh(g,mountainMaterial);group.add(mountain);
    if(fire && i%5===0) {
      const cap=new THREE.Mesh(new THREE.CircleGeometry(2,12),glow);
      cap.rotation.x=-Math.PI/2;cap.position.set(cx+4,-8+h,cz);group.add(cap);
      const smoke=new THREE.MeshStandardMaterial({color:0x695b68,transparent:true,opacity:.2,depthWrite:false,flatShading:true});
      for(let j=0;j<5;j++) {
        const puff=new THREE.Mesh(new THREE.IcosahedronGeometry(2+j*1.2,1),smoke);
        puff.position.set(cx+4+j*2.3,-5+h+j*3,cz);group.add(puff);
      }
    }
  }
  // Low ground cover remains below the player's feet and has no blocking volume.
  const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(.12,.65,3),
    new THREE.MeshStandardMaterial({color:v.high,flatShading:true}),600);
  const obj=new THREE.Object3D();let count=0;
  for(let i=0;i<600;i++) {
    const x=(rand()-.5)*195,z=(rand()-.5)*195;
    if(Math.abs(x-riverX(z))<8) continue;
    if(d==='VANAHEIM' && forestTrailDistance(x,z)<2.8) continue;
    obj.position.set(x,height(x,z,d)+.12,z);obj.rotation.set(0,rand()*6,(rand()-.5)*.6);
    obj.scale.setScalar(.35+rand()*.8);obj.updateMatrix();grass.setMatrixAt(count++,obj.matrix);
  }
  grass.count=count;group.add(grass);

  if(d==='ALFHEIM' || d==='VANAHEIM' || d==='MIDGARD') {
    const trees=solidLayout(seed,d).filter(s=>s.shape==='trunk');
    const crownGeometry=new THREE.IcosahedronGeometry(1,2);
    const vertices=crownGeometry.getAttribute('position');
    for(let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
      const r=1+.16*Math.sin(x*9+z*4)*Math.cos(y*7-z*6)+.08*Math.sin(z*13+x*11);
      vertices.setXYZ(i,x*r,y*r,z*r);
    }
    const crowns=new THREE.InstancedMesh(crownGeometry,
      new THREE.MeshStandardMaterial({color:d==='VANAHEIM'?0x456f36:0x829753,roughness:1,flatShading:false}),trees.length*3);
    const branches=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.19,1,6),
      new THREE.MeshStandardMaterial({color:0x62503e,roughness:1}),trees.length*3);
    const up=new THREE.Vector3(0,1,0), direction=new THREE.Vector3();
    let i=0;
    for(const tree of trees) {
      const top=height(tree.x,tree.z,d)+tree.offset+tree.height;
      for(let j=0;j<3;j++) {
        const a=j*Math.PI*2/3+tree.angle;
        obj.position.set(tree.x+Math.cos(a)*.85,top+.45+(j===0?.7:0),tree.z+Math.sin(a)*.85);
        obj.rotation.set(.1, a, .15); obj.scale.set(1.55, .85,1.55);
        obj.updateMatrix(); crowns.setMatrixAt(i++,obj.matrix);
        direction.set(Math.cos(a)*.95,1.45,Math.sin(a)*.95);
        obj.position.set(tree.x+direction.x*.5,top-.85+direction.y*.5,tree.z+direction.z*.5);
        obj.quaternion.setFromUnitVectors(up,direction.clone().normalize());
        obj.scale.set(1,direction.length(),1);obj.updateMatrix();branches.setMatrixAt(i-1,obj.matrix);
      }
    }
    crowns.castShadow=true; group.add(crowns,branches);
  }
  // Large silhouettes stay outside the playable area.
  if(d==='VOID' || d==='NIFLHEIM' || d==='NIDAVELLIR' || d==='JOTUNHEIM') {
    const geo=d==='VOID' ? new THREE.CylinderGeometry(1,.12,1,7) :
      d==='NIDAVELLIR' ? new THREE.CylinderGeometry(.82,1,1,6) :
      new THREE.ConeGeometry(1,1,d==='JOTUNHEIM'?5:7);
    const formations=new THREE.InstancedMesh(geo,rock,36);
    for(let i=0;i<36;i++) {
      const a=i*Math.PI*2/36, r=140+rand()*38;
      obj.position.set(Math.cos(a)*r,d==='VOID'?12+rand()*32:4+rand()*8,Math.sin(a)*r);
      obj.rotation.set(0,rand()*6,d==='VOID' ? .1 : (rand()-.5)*.25);
      obj.scale.set(3+rand()*5,12+rand()*24,3+rand()*5);
      obj.updateMatrix();formations.setMatrixAt(i,obj.matrix);
    }
    group.add(formations);
  }
}
