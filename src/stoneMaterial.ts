import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';

export function stoneMaterial(color:number,d:Dimension) {
  const material=new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 stonePos;')
      .replace('#include <project_vertex>',`
        vec4 stoneVertex=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          stoneVertex=instanceMatrix*stoneVertex;
        #endif
        stonePos=(modelMatrix*stoneVertex).xyz;
        #include <project_vertex>
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 stonePos;
      float stoneHash(vec3 p) { return fract(sin(dot(p,vec3(17.1,113.5,27.7)))*43758.5453); }
      float stoneNoise(vec3 p) {
        vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(stoneHash(i),stoneHash(i+vec3(1,0,0)),f.x),
          mix(stoneHash(i+vec3(0,1,0)),stoneHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(stoneHash(i+vec3(0,0,1)),stoneHash(i+vec3(1,0,1)),f.x),
          mix(stoneHash(i+vec3(0,1,1)),stoneHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grain=stoneNoise(stonePos*3.0)*.55+stoneNoise(stonePos*13.0)*.25+stoneNoise(stonePos*.65)*.20;
        float bands=sin(stonePos.y*5.5+stoneNoise(stonePos*.6)*4.0);
        diffuseColor.rgb*=.70+grain*.53+bands*.055;
      `);
  };
  material.customProgramCacheKey=()=> 'stone-'+d;
  return material;
}
