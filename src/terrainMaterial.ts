import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { retainTerrainDetail } from './terrainDetail';

// A tileable, mipmapped fracture field keeps the expensive cell search off the GPU.
function basaltFractures() {
  const size=512,cells=24,data=new Uint8Array(size*size*4);
  const points=new Float32Array(cells*cells*2);
  function hash(x:number,y:number,s:number) {
    let n=Math.imul(x+17,374761393)^Math.imul(y+31,668265263)^s;
    n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
  }
  for(let y=0;y<cells;y++) for(let x=0;x<cells;x++) {
    const i=(y*cells+x)*2;points[i]=hash(x,y,71);points[i+1]=hash(x,y,173);
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const px=x/size*cells,py=y/size*cells,cx=Math.floor(px),cy=Math.floor(py);
    let a=8,b=8;
    for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++) {
      const ix=(cx+k+cells)%cells,iy=(cy+j+cells)%cells,i=(iy*cells+ix)*2;
      const dx=k+points[i]-(px-cx),dy=j+points[i+1]-(py-cy),dist=dx*dx+dy*dy;
      if(dist<a){b=a;a=dist;}else if(dist<b)b=dist;
    }
    const edge=Math.sqrt(b)-Math.sqrt(a),t=Math.max(0,Math.min(1,(edge-.006)/.034));
    const v=Math.round(255*(1-t*t*(3-2*t))),i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipMapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}

export function terrainMaterial(d:Dimension) {
  const fire=d==='MUSPELHEIM';
  const fractures=fire?basaltFractures():undefined;
  const {texture:detail,release}=retainTerrainDetail(d);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,map:detail,bumpMap:detail,bumpScale:1.2,flatShading:false,roughness:fire ? .93 : .78});
  mat.addEventListener('dispose',release);
  if(fractures) mat.addEventListener('dispose',()=>fractures.dispose());
  const surface:Record<Dimension,string>={
    ASGARD:'float bands=sin(terrainPos.y*3.0+grit*2.0); diffuseColor.rgb*=.96+bands*.06;',
    HELHEIM:'float decay=terrainNoise(terrainPos.xz*.41); diffuseColor.rgb*=mix(vec3(.65,.76,.75),vec3(1.05,1.1,.95),decay);',
    MIDGARD:'float soil=terrainNoise(terrainPos.xz*.27); diffuseColor.rgb*=mix(vec3(.78,.72,.59),vec3(1.04,1.12,.9),soil);',
    VANAHEIM:`float moss=terrainNoise(terrainPos.xz*.23);
      diffuseColor.rgb*=mix(vec3(.7,.8,.65),vec3(1.1,1.15,.9),moss);
      float trailX=-4.0+4.0*sin(terrainPos.z*.05)+2.0*sin(terrainPos.z*.11);
      float trail=1.0-smoothstep(1.15,2.5,abs(terrainPos.x-trailX)+grit*.65);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.235,.145)*(.75+grit*.4),trail*.88);`,
    MUSPELHEIM:`vec2 crackPos=terrainPos.xz/36.0+vec2(grit*.0025,grit*.0021);
      float heatMask=smoothstep(.53,.80,terrainNoise(terrainPos.xz*.085));
      float seam=texture2D(basaltCracks,crackPos).r*heatMask;
      diffuseColor.rgb*=mix(.55,1.25,grit)*(1.0-seam*.65);`,
    NIFLHEIM:'float strata=sin(terrainPos.y*8.0+grit*3.0)*.035; diffuseColor.rgb*=1.0+strata;',
    ALFHEIM:'float moss=terrainNoise(terrainPos.xz*.36); diffuseColor.rgb*=mix(vec3(.74,.83,.68),vec3(1.14,1.08,.85),moss);',
    NIDAVELLIR:'float strata=smoothstep(.72,.95,abs(sin(terrainPos.y*3.0+grit))); diffuseColor.rgb*=1.0-strata*.23;',
    VOID:'float rings=sin(length(terrainPos.xz+vec2(25.,-12.))*2.1+grit); diffuseColor.rgb*=.93+rings*.08;',
    JOTUNHEIM:'float strata=sin(terrainPos.y*2.8+grit*2.0); diffuseColor.rgb*=.93+strata*.09;'
  };
  mat.onBeforeCompile=shader=>{
    if(fractures) shader.uniforms.basaltCracks={value:fractures};
    const noise=`
      varying vec3 terrainPos;
      ${fire?'uniform sampler2D basaltCracks;':''}
      float terrainHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float terrainNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(terrainHash(i),terrainHash(i+vec2(1,0)),f.x),
          mix(terrainHash(i+vec2(0,1)),terrainHash(i+vec2(1,1)),f.x),f.y);
      }`;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 terrainPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPos=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+noise)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grit=terrainNoise(terrainPos.xz*1.8)*.55+terrainNoise(terrainPos.xz*7.3)*.25+terrainNoise(terrainPos.xz*.32)*.20;
        diffuseColor.rgb*=.72+grit*.50;
        ${surface[d]}
      `)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        ${fire ? 'totalEmissiveRadiance+=vec3(1.8,.22,.018)*seam;' : ''}
      `);
  };
  mat.customProgramCacheKey=()=> 'terrain-'+d;
  return mat;
}
