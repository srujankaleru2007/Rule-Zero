import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { characters, type CharacterId } from './characters';
import { createExplorer } from './explorer';
import { disposeGroup } from './world';
import './characterPicker.css';

export default function CharacterPicker({value,onChange}:{value:CharacterId;onChange:(id:CharacterId)=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    const element=host.current;
    if(!element) return;
    let renderer:THREE.WebGLRenderer;
    try { renderer=new THREE.WebGLRenderer({antialias:true,alpha:true}); }
    catch { setUnavailable(true); return; }
    setUnavailable(false);
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled=true;
    element.appendChild(renderer.domElement);
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.1,30);
    camera.position.set(0,1.25,-4.15); camera.lookAt(0,.95,0);
    scene.add(new THREE.HemisphereLight(0xe3edff,0x766074,2.2));
    const key=new THREE.DirectionalLight(0xffe2be,3);
    key.position.set(2,4,-3); key.castShadow=true; key.shadow.mapSize.set(512,512); scene.add(key);
    const rim=new THREE.DirectionalLight(0xb899ff,2);
    rim.position.set(-2,2,2); scene.add(rim);
    const explorer=createExplorer(value); scene.add(explorer.root);
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(1.08,1.15,.12,48),
      new THREE.MeshStandardMaterial({color:0x5c4a3d,metalness:.65,roughness:.65}));
    plinth.position.y=-.08; plinth.receiveShadow=true; scene.add(plinth);
    const rimRing=new THREE.Mesh(new THREE.TorusGeometry(.99,.012,5,64),
      new THREE.MeshStandardMaterial({color:0xc38d58,emissive:0x58300d,emissiveIntensity:.5}));
    rimRing.rotation.x=Math.PI/2; rimRing.position.y=-.012; scene.add(rimRing);
    const resize=()=>{
      const w=element.clientWidth,h=element.clientHeight;
      if(w && h) {renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
    };
    const observer=new ResizeObserver(resize); observer.observe(element); resize();
    let frame=0;
    const draw=(now:number)=>{
      explorer.root.rotation.y=Math.sin(now*.0005)*.55;
      explorer.animate({time:now*.001,velocityX:0,velocityZ:0,grounded:true,ground:()=>0});
      renderer.render(scene,camera); frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(frame); observer.disconnect();
      explorer.dispose(); disposeGroup(scene); renderer.dispose(); renderer.domElement.remove();
    };
  },[value]);
  return <section className="character-picker" aria-label="Character selection">
    <div className="character-heading">PLAYABLE CHARACTER</div>
    <div className="character-preview" ref={host}>{unavailable && <span>Preview unavailable</span>}</div>
    <div className="character-options">
      <div className="character-nav">
        <button type="button" aria-label="Previous character" onClick={()=>onChange(characters[(characters.findIndex(c=>c.id===value)+characters.length-1)%characters.length].id)}>‹</button>
        <select id="character-select" aria-label="Playable character" value={value} onChange={e=>onChange(e.target.value as CharacterId)}>
        {characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span>{characters.findIndex(c=>c.id===value)+1} / {characters.length}</span>
        <button type="button" aria-label="Next character" onClick={()=>onChange(characters[(characters.findIndex(c=>c.id===value)+1)%characters.length].id)}>›</button>
      </div>
      <div className="character-tags"><span>CLASS / EXPLORER</span><span>MODEL / {characters.find(c=>c.id===value)?.rig.toUpperCase()}</span></div>
    </div>
  </section>;
}
