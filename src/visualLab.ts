import * as THREE from 'three';
import { createWorld, disposeGroup, height } from './world';
import { createSky } from './sky';
import { visuals } from './dimensionVisuals';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { selectiveBloom } from './selectiveBloom';
import { realmConfigs } from './realmConfig';
import { riverX } from '../shared/terrain';

const host=document.getElementById('lab')!;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(65,1,.1,400);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
  const message=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n');
  console.error(message);
  let error=document.getElementById('shader-error');
  if(!error) {error=document.createElement('pre');error.id='shader-error';error.style.cssText='position:absolute;bottom:0;left:0;max-width:90vw;background:#520e18;color:white;z-index:5;white-space:pre-wrap';host.append(error);}
  error.textContent=message;
};
renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.2;host.appendChild(renderer.domElement);
const d='MUSPELHEIM', seed=82411, v=visuals[d], config=realmConfigs[d], sky=createSky();
sky.setDimension(d);scene.add(sky.dome);scene.background=new THREE.Color(v.sky);
scene.fog=new THREE.FogExp2(config.fog.color,config.fog.density);
const ambient=new THREE.HemisphereLight(v.light,v.ground,1.6);
const sun=new THREE.DirectionalLight(v.light,2);sun.position.set(35,65,-35);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:160});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0005;
const rim=new THREE.DirectionalLight(config.lights.rim,1.15);rim.position.set(-25,22,18);scene.add(ambient,sun,rim);
const world=createWorld(d,seed);scene.add(world);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1,1),.45,.35,1.35));composer.addPass(new OutputPass());
const params=new URLSearchParams(location.search), label=params.get('label')==='before'?'before':params.get('label')==='river'?'river':'after';
const plain=params.has('plain');
const selective=selectiveBloom(renderer,scene);
const x=0,z=22,y=height(x,z,d,seed);
camera.position.set(x-5,y+3.3,z+5);camera.lookAt(12,y+3,-28);
if(label==='river') {
  camera.position.set(riverX(34,d,seed)-9,height(riverX(34,d,seed)-9,34,d,seed)+3.3,34);
  camera.lookAt(riverX(-23,d,seed),0,-23);
}
sky.dome.position.copy(camera.position);
const panel=document.createElement('div');panel.style.cssText='position:absolute;left:12px;top:12px;padding:10px;background:#17141ddd;color:#fff;z-index:2;display:flex;gap:10px;align-items:center';
const stats=document.createElement('span');stats.textContent='Measuring FPS…';panel.append(stats);
const save=document.createElement('button');save.textContent='Save screenshot';panel.append(save);host.append(panel);
// Fixed capture dimensions keep comparisons independent of the browser window.
function resize(){const w=1280,h=720;renderer.setSize(w,h,false);renderer.domElement.style.cssText='width:100%;height:100%;object-fit:contain';composer.setSize(w,h);selective.size(w,h,.45);camera.aspect=w/h;camera.updateProjectionMatrix();}
window.addEventListener('resize',resize);resize();
let start=performance.now(),frames=0,fps=0;
function draw(now:number){
  frames++;
  if(now-start>=2000){fps=frames*1000/(now-start);stats.textContent='Muspelheim '+label+' / '+fps.toFixed(1)+' FPS';frames=0;start=now;}
  world.userData.updateRiver?.(now*.001);world.userData.updateMuspelheim?.(now*.001,{x,z});
  sky.update(now*.001);
  if(plain) renderer.render(scene,camera);
  else selective.draw(camera,now*.001,config.colorGrade.heat);
  requestAnimationFrame(draw);
}
save.onclick=()=>{
  if(!fps) {stats.textContent='Wait for FPS measurement';return;}
  renderer.domElement.toBlob(async blob=>{
    if(!blob) return;
    try {
      const response=await fetch('/__visual-lab/capture',{method:'POST',
        headers:{'x-visual-stage':label,'x-visual-fps':String(fps)},body:blob});
      if(!response.ok) throw Error('Capture failed');
      save.textContent='Saved '+label;
    } catch {save.textContent='Capture failed';}
  },'image/png');
};
requestAnimationFrame(draw);
