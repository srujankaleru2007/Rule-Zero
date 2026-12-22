import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Render an occluded emissive pass at reduced resolution before compositing.
export function selectiveBloom(renderer:THREE.WebGLRenderer,scene:THREE.Scene) {
  const bloomComposer=new EffectComposer(renderer);
  bloomComposer.renderToScreen=false;
  const bloomRender=new RenderPass(scene,new THREE.Camera());
  const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.65,.45,.8);
  bloomComposer.addPass(bloomRender);bloomComposer.addPass(bloom);
  const main=new EffectComposer(renderer), render=new RenderPass(scene,new THREE.Camera());
  const combine=new ShaderPass({
    uniforms:{tDiffuse:{value:null},bloomTexture:{value:null},heat:{value:0},time:{value:0}},
    vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D tDiffuse,bloomTexture;uniform float heat,time;varying vec2 vUv;
      void main(){
        vec2 uv=vUv;
        float band=(1.0-smoothstep(.12,.64,uv.y))*heat;
        uv.x+=sin(uv.y*115.0+time*2.7+sin(uv.x*31.0-time))* .0012*band;
        uv.y+=cos(uv.x*75.0+time*1.8)*.0006*band;
        vec4 base=texture2D(tDiffuse,uv);
        gl_FragColor=vec4(base.rgb+texture2D(bloomTexture,uv).rgb,base.a);
      }`
  });
  main.addPass(render);main.addPass(combine);main.addPass(new OutputPass());
  const black=new THREE.MeshBasicMaterial({color:0x000000,fog:false});
  const emissive=new Map<THREE.Material,THREE.MeshBasicMaterial>();
  const replaced=new Map<THREE.Object3D,THREE.Material|THREE.Material[]>();
  const hidden:THREE.Object3D[]=[];
  function bloomMaterial(m:THREE.Material):THREE.Material|null {
    if(m.userData.bloom) return m;
    const standard=m as THREE.MeshStandardMaterial;
    if(standard.emissive && standard.emissive.getHex()!==0 && standard.emissiveIntensity>0) {
      let copy=emissive.get(m);
      if(!copy) {
        copy=new THREE.MeshBasicMaterial({color:standard.emissive.clone().multiplyScalar(standard.emissiveIntensity),fog:true});
        emissive.set(m,copy);
      }
      return copy;
    }
    return null;
  }
  function size(w:number,h:number,scale=.5) {
    main.setSize(w,h);bloomComposer.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)));
  }
  function draw(camera:THREE.Camera,time:number,heat:number) {
    bloomRender.camera=camera;render.camera=camera;
    const background=scene.background, fogColor=scene.fog?.color.clone();
    scene.background=new THREE.Color(0);scene.fog?.color.set(0);
    scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments || o instanceof THREE.Sprite)) return;
      if(!o.visible) return;
      const original=o.material;
      if(!original) return;
      const list=Array.isArray(original)?original:[original];
      const lit=list.map(bloomMaterial);
      if(lit.every(m=>m!==null) && lit.every((m,i)=>m===list[i])) {
        for(const m of list) if(m.userData.emissionPass) m.userData.emissionPass.value=1;
        return;
      }
      if(!(o instanceof THREE.Mesh)) {hidden.push(o);o.visible=false;return;}
      replaced.set(o,original);o.material=Array.isArray(original) ? lit.map(m=>m??black) : lit[0]??black;
    });
    const shadowUpdate=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try {bloomComposer.render();}
    finally {
      renderer.shadowMap.autoUpdate=shadowUpdate;
      for(const [o,m] of replaced) (o as THREE.Mesh).material=m;
      replaced.clear();for(const o of hidden) o.visible=true;hidden.length=0;
      scene.traverse(o=>{
        if(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Sprite) {
          for(const m of (Array.isArray(o.material)?o.material:[o.material])) if(m.userData.emissionPass) m.userData.emissionPass.value=0;
        }
      });
      scene.background=background;if(fogColor && scene.fog) scene.fog.color.copy(fogColor);
    }
    combine.uniforms.bloomTexture.value=bloom.renderTargetsHorizontal[0].texture;
    combine.uniforms.time.value=time;combine.uniforms.heat.value=heat;main.render();
  }
  function dispose(){bloomComposer.dispose();bloom.dispose();main.dispose();combine.dispose();black.dispose();emissive.forEach(m=>m.dispose());}
  return {size,draw,dispose};
}
