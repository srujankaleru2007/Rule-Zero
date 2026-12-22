import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { riverX, riverWidth, waterLevel } from '../shared/geography';
import { visuals } from './dimensionVisuals';

export function createRiver(d:Dimension,seed=0) {
  const fire=d==='MUSPELHEIM';
  const ice=d==='NIFLHEIM';
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<=180;i++) {
    const z=-110+i*220/180, x=riverX(z,d,seed), width=riverWidth(z,d,seed)+2;
    for(let j=0;j<2;j++) {
      positions.push(x+(j?width:-width),waterLevel+(ice?.14:0),z); uv.push(j,i/180);
    }
    if(i) {const a=i*2;indices.push(a-2,a,a+1,a-2,a+1,a-1);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{time:{value:0},tint:{value:new THREE.Color(visuals[d].accent)}},transparent:!fire && !ice,depthWrite:fire || ice,side:THREE.DoubleSide,
    defines:fire ? {LAVA:1} : ice ? {ICE:1} : {},
    vertexShader:`
      varying vec3 wp; varying vec2 st;
      void main(){ wp=position; st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader:`
      uniform float time; uniform vec3 tint; varying vec3 wp; varying vec2 st;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main(){
        vec2 p=wp.xz;
        float n=noise(p*1.5+vec2(time*.22,-time*.35))*.6+
          noise(p*4.0-vec2(time*.13,time*.21))*.4;
        #ifdef LAVA
          float flow=noise(p*.65+vec2(n*1.7,time*.045));
          float cracks=1.0-smoothstep(.025,.12,abs(flow-.5));
          vec3 col=mix(vec3(.075,.018,.013),vec3(.52,.055,.008),n);
          col+=vec3(2.8,.62,.055)*cracks;
          gl_FragColor=vec4(col,1.0);
        #elif defined(ICE)
          float fissure=1.0-smoothstep(.012,.055,abs(noise(p*.9)-.5));
          vec3 col=mix(vec3(.08,.19,.29),vec3(.48,.72,.83),n);
          col*=1.0-fissure*.45;
          gl_FragColor=vec4(col,1.0);
        #else
          vec3 viewDir=normalize(cameraPosition-wp);
          float fres=pow(1.0-max(viewDir.y,0.0),3.0);
          float ripple=sin(p.y*9.0+p.x*2.0+n*8.0-time*1.4)*.5+.5;
          float foam=smoothstep(.77,.98,n*.7+ripple*.3);
          vec3 col=mix(vec3(.015,.06,.085),tint*.55,fres*.8+n*.2);
          col+=vec3(.36,.65,.76)*foam*.65;
          gl_FragColor=vec4(col,.57+fres*.35);
        #endif
        float fog=1.0-exp(-length(cameraPosition-wp)*.008);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,
          ${fire ? 'vec3(.32,.15,.12)' : 'vec3(.25,.39,.53)'},fog*.65);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new THREE.Mesh(geometry,material); mesh.renderOrder=1;
  if(fire) material.userData.bloom=true;
  return {mesh,update(time:number){material.uniforms.time.value=time;}};
}
