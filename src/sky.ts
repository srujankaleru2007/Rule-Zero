import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';
import { realmConfigs } from './realmConfig';

export function createSky() {
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false,
    uniforms:{
      horizon:{value:new THREE.Color()}, zenith:{value:new THREE.Color()},
      smoke:{value:0}, clock:{value:0},
      sunColor:{value:new THREE.Color()}, sunDirection:{value:new THREE.Vector3(.55,.21,-.8).normalize()}
    },
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform vec3 horizon, zenith, sunColor, sunDirection;
      uniform float smoke,clock;
      varying vec3 direction;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(direction);
        float elevation=smoothstep(-.08,.72,d.y);
        vec3 col=mix(horizon,zenith,elevation);
        float sun=max(0.0,dot(d,sunDirection));
        col+=sunColor*(pow(sun,20.0)*.24+pow(sun,260.0)*1.3);
        vec2 uv=d.xz/max(.18,d.y+.25);
        float cloud=noise(uv*2.0)*.48+noise(uv*4.2)*.27+noise(uv*9.1)*.16+noise(uv*19.0)*.09;
        float cover=smoothstep(.39,.78,cloud)*smoothstep(.0,.23,d.y);
        col=mix(col,col*.32+sunColor*.045,cover*.83);
        col+=sunColor*pow(sun,8.0)*smoothstep(.43,.67,cloud)*.10;
        if(smoke>0.0) {
          vec2 drift=uv*1.7+vec2(clock*.009,0.0);
          float plume=noise(drift)*.53+noise(drift*2.7)*.28+noise(drift*6.1)*.19;
          float density=smoothstep(.34,.68,plume)*smoke*smoothstep(-.02,.18,d.y);
          col=mix(col,vec3(.036,.024,.036)+sunColor*.025,density*.92);
        }
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(310,32,16),material);
  dome.renderOrder=-10;
  function setDimension(d:Dimension) {
    const v=realmConfigs[d].sky;
    material.uniforms.horizon.value.set(v.horizon);
    material.uniforms.zenith.value.set(v.zenith);
    material.uniforms.sunColor.value.set(v.sun);material.uniforms.smoke.value=v.smoke;
  }
  setDimension('MUSPELHEIM');
  return { dome, setDimension,update(t:number){material.uniforms.clock.value=t;} };
}
