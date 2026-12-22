import * as THREE from 'three';
import { otherDimension, shiftDimensions, type Dimension, type Decision } from '../shared/contracts';
import { createWorld, prepareWorld, disposeGroup, height, hazards, landmarks, EXTENT, random } from './world';
import { createExtractionBeacon } from './extractionBeacon';
import { advanceExtraction, idleExtraction, extractionRules, scoring, type Outcome, type RunResult } from '../shared/solo';
import { energyLocations, standingRules, type RivalLink, type RivalInput } from '../shared/rivalry';
import { createShelters } from './shelters';
import { inWater, waterLevel } from '../shared/geography';
import { createSky } from './sky';
import { ExplorerPhysics } from './physics';
import { createExplorer } from './explorer';
import type { CharacterId } from './characters';
import { visuals } from './dimensionVisuals';
import { PHYSICS_STEP, realmPhysics, stepTemperature, temperatureDamage, destinationPlacement, stepStamina, surfaceTraction, lavaDamage } from '../shared/realmPhysics';
import { createEcosystem, advanceEcosystem, creatureDamage, harvestPlant, nearbyHerb, type Ecosystem } from '../shared/ecosystem';
import { realmLife } from '../shared/realmLife';
import { realmFeatures, featureDamage, featureWind, type RealmFeature } from '../shared/realmEvents';
import { nextView, type ViewMode } from '../shared/views';
import { weatherAt, rockfallDamage, fireDamage } from '../shared/environment';
import { worldAudio } from './audio';
import { terrainSurfaceHeight } from '../shared/terrain';
import { realmConfigs } from './realmConfig';
import { selectiveBloom } from './selectiveBloom';
import { graphicsSettings, type GraphicsQuality } from './graphicsQuality';
import { riverX, riverWidth } from '../shared/terrain';
import { pickupBursts } from './pickupBurst';
import { spawnRealm, spawnPosition } from '../shared/spawn';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type Snapshot = {
  dimension: Dimension; health: number; score: number; energy: number; elapsed: number;
  remaining: number; source: string; warning: boolean; shifting: boolean; ended: boolean;
  discoveries: number; extractionDistance: number; extractionProgress: number;
  extractionStatus: 'idle' | 'charging' | 'interrupted' | 'complete'; result: RunResult | null;
  stamina:number; temperature:number; gatherNotice:string;
  view:ViewMode;
  returning:boolean;
};
type Session = { playerId: string; dimension: Dimension; seed: number; eventId: string; scheduledAt: number; serverNow: number; source: string; decision: Decision };
export async function openSession(): Promise<Session> {
  const r = await fetch('/api/session', { method: 'POST', signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('Director unavailable');
  return r.json();
}
export class Game {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(65,1,.1,400);
  private mapCamera = new THREE.OrthographicCamera(-20,20,20,-20,.1,400);
  private renderPass:RenderPass;
  private view:ViewMode='third';
  private viewChanged=true;
  private zoom=1;
  private renderer: THREE.WebGLRenderer;
  private world: THREE.Group;
  private explorer:ReturnType<typeof createExplorer>;
  private avatar:THREE.Group;
  private visualVelocity=new THREE.Vector3();
  private accumulator=0;
  private bodyTemperature=37;
  private stamina=100;
  private ecosystems:Partial<Record<Dimension,Ecosystem>>={};
  private features:RealmFeature[]=[];
  private get ecosystem() { return this.ecosystems[this.dimension] ??= createEcosystem(this.seed,this.dimension); }
  private gatherHeld=false;
  private gatherNotice='';
  private noticeUntil=0;
  private physics: ExplorerPhysics;
  private composer: EffectComposer;
  private selective?:ReturnType<typeof selectiveBloom>;
  private quality:GraphicsQuality;
  private sky=createSky();
  private gems = new THREE.Group();
  private bursts=pickupBursts();
  private light = new THREE.DirectionalLight(0xffffff, 2);
  private ambient = new THREE.HemisphereLight(0xffffff,0x333344,1.6);
  private rim = new THREE.DirectionalLight(0xc8a5ff,1.15);
  private particles: THREE.Points;
  private keys = new Set<string>();
  private position = new THREE.Vector3(0,0,22);
  private velocity = new THREE.Vector3();
  private yaw = 0;
  private pitch = .12;
  private vertical = 0;
  private grounded = true;
  private frame = 0;
  private previous = 0;
  private elapsed = 0;
  private health = 100;
  private energy = 0;
  private score = 0;
  private dimension: Dimension = 'MUSPELHEIM';
  private deadline: number;
  private shiftUntil = 0;
  private graceUntil = 0;
  private returningUntil=0;
  private busy = false;
  private preparing:Dimension|null=null;
  private preparation=0;
  private retry:{dimension:Dimension;proposal?:Decision;at:number}|null=null;
  private ended = false;
  private lastHud = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private source: string;
  private session: Session | null;
  private collected = new Set<number>();
  private discovered = new Set<number>();
  private beacon = createExtractionBeacon();
  private shelters = createShelters();
  private extraction = { ...idleExtraction };
  private interruptedUntil = 0;
  private result: RunResult | null = null;
  private runId = globalThis.crypto?.randomUUID?.() ?? Date.now()+'-'+Math.random();
  private rivalInput: RivalInput={x:0,z:0,run:false,extracting:false};
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private seed: number;
  private reduced: boolean;
  private modifiers = { gravity: 1, friction: 0.85, hazardIntensity: 0.75 };
  constructor(private host: HTMLElement, session: Session | null, private update: (s: Snapshot) => void, reduced: boolean, private rival?: RivalLink, character:CharacterId='explorer',quality:GraphicsQuality='balanced') {
    this.explorer=createExplorer(character);
    this.avatar=this.explorer.root;
    const rivalPlayer=rival?.room.players.find(p=>p.id===rival.playerId);
    this.session = session; this.seed = rival?.room.seed ?? session?.seed ?? Math.floor(Math.random()*999999)+1; this.source = rival ? 'match server' : session?.source ?? 'offline';
    this.dimension=rivalPlayer?.dimension ?? session?.dimension ?? spawnRealm(Math.random()*shiftDimensions.length);
    this.deadline = performance.now() + (session ? session.scheduledAt-session.serverNow : 35000);
    this.reduced = reduced;
    this.quality=quality;
    const graphics=graphicsSettings[quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,graphics.pixelRatio));
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    host.appendChild(this.renderer.domElement);
    this.scene.add(this.ambient,this.light,this.rim,this.rim.target);
    this.light.position.set(35,65,-35);
    this.light.castShadow=true;
    this.light.shadow.mapSize.set(graphics.shadow,graphics.shadow);
    Object.assign(this.light.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:160});
    this.light.shadow.camera.updateProjectionMatrix();
    this.light.shadow.bias=-.0005;
    this.scene.add(this.sky.dome,this.light.target);
    this.features=realmFeatures(this.dimension,this.seed);
    this.world = createWorld(this.dimension,this.seed,this.ecosystem); this.scene.add(this.world);
    const spawn=rivalPlayer ?? spawnPosition(this.dimension,this.seed);
    this.position.set(spawn.x,spawn.y ?? terrainSurfaceHeight(spawn.x,spawn.z,this.dimension,this.seed)+.08,spawn.z);
    this.physics=new ExplorerPhysics((this.world.children[0] as THREE.Mesh).geometry,this.position,this.seed,this.dimension);
    this.scene.add(this.avatar,this.gems,this.beacon.root);
    this.scene.add(this.bursts.points);
    if(rival?.room.mode==='last-standing') {
      this.beacon.root.visible=false;
      this.scene.add(this.shelters.root); this.shelters.update(this.dimension,this.seed);
    }
    this.beacon.update(this.dimension,0,this.seed);
    this.composer=new EffectComposer(this.renderer);
    this.renderPass=new RenderPass(this.scene,this.camera);
    this.composer.addPass(this.renderPass);
    if(graphics.bloom) this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1,1),.45,.35,1.35));
    this.composer.addPass(new OutputPass());
    const rng = random(this.seed);
    const gemMat = new THREE.MeshStandardMaterial({ color:'#79f5d6', emissive:'#21bd9b', emissiveIntensity:2, metalness:.2 });
    for (const {x,z,index:i} of energyLocations(this.seed)) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.52,0),gemMat);
      if(rival?.room.mode==='last-standing' && i>=standingRules.resourceCount) gem.visible=false;
      gem.userData = { x,z,index:i }; this.gems.add(gem);
    }
    const points = new Float32Array(550*3);
    for (let i=0;i<550;i++) { points[i*3]=(rng()-.5)*160; points[i*3+1]=rng()*27; points[i*3+2]=(rng()-.5)*160; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(points,3));
    this.particles = new THREE.Points(pg,new THREE.PointsMaterial({ color:'#ffb877', size:.095, transparent:true, opacity:.7, depthWrite:false }));
    this.scene.add(this.particles); this.applyAtmosphere();
    worldAudio.transition(this.dimension);
    this.resizeObserver = new ResizeObserver(this.resize); this.resizeObserver.observe(host); this.resize();
    window.addEventListener('keydown',this.keydown); window.addEventListener('keyup',this.keyup);
    window.addEventListener('blur',this.blur); window.addEventListener('pointermove',this.move);
    this.host.addEventListener('wheel',this.wheel,{passive:false});
    host.addEventListener('pointerdown',this.down); window.addEventListener('pointerup',this.up);
    this.frame = requestAnimationFrame(this.tick);
  }
  private applyAtmosphere() {
    const v=visuals[this.dimension], config=realmConfigs[this.dimension];
    const sky = new THREE.Color(v.sky);
    this.sky.setDimension(this.dimension);
    this.scene.background=sky; this.scene.fog=new THREE.FogExp2(config.fog.color,config.fog.density);
    this.light.color.set(config.lights.key);
    this.rim.color.set(config.lights.rim);
    this.ambient.color.set(config.lights.key);
    this.ambient.groundColor.set(config.lights.ground);
    this.renderer.toneMappingExposure=config.colorGrade.exposure;
    if(this.dimension==='MUSPELHEIM' && graphicsSettings[this.quality].bloom && !this.selective) {
      this.selective=selectiveBloom(this.renderer,this.scene);
      this.selective.size(this.host.clientWidth,this.host.clientHeight,graphicsSettings[this.quality].bloomScale);
    }
    (this.particles.material as THREE.PointsMaterial).color.set(v.particles);
    (this.particles.material as THREE.PointsMaterial).size=this.dimension==='NIFLHEIM' ? .15 : .095;
  }
  private resize = () => {
    const w=this.host.clientWidth, h=this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w,h); this.camera.aspect=w/h; this.camera.updateProjectionMatrix();
    const aspect=w/h, size=19;
    this.mapCamera.left=-size*aspect; this.mapCamera.right=size*aspect;
    this.mapCamera.top=size; this.mapCamera.bottom=-size; this.mapCamera.updateProjectionMatrix();
    this.composer.setSize(w,h);
    this.selective?.size(w,h,graphicsSettings[this.quality].bloomScale);
  };
  private keydown = (e: KeyboardEvent) => {
    if(e.code==='KeyV' && !e.repeat) this.setView(nextView(this.view));
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
  };
  private keyup = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  setView(view:ViewMode) { if(this.view!==view) {this.view=view;this.viewChanged=true;this.zoom=1;} }
  private wheel = (e:WheelEvent) => {
    if(this.view==='first') return;
    e.preventDefault(); this.zoom=THREE.MathUtils.clamp(this.zoom*Math.exp(e.deltaY*.001),.65,1.8);
  };
  private blur = () => { this.keys.clear(); this.dragging=false; };
  private down = (e: PointerEvent) => {
    this.dragging=true; this.lastX=e.clientX; this.lastY=e.clientY;
    if (e.button===0 && !document.pointerLockElement) {
      try { const p=this.renderer.domElement.requestPointerLock(); if (p) p.catch(()=>{}); } catch { /* drag remains available */ }
    }
  };
  private up = () => { this.dragging=false; };
  private move = (e: PointerEvent) => {
    if (document.pointerLockElement === this.renderer.domElement || this.dragging) {
      const locked = document.pointerLockElement === this.renderer.domElement;
      const dx=locked ? e.movementX : e.clientX-this.lastX, dy=locked ? e.movementY : e.clientY-this.lastY;
      this.yaw -= dx*.0028; this.pitch=THREE.MathUtils.clamp(this.pitch+dy*.0024,-1.2,1.2);
      this.lastX=e.clientX; this.lastY=e.clientY;
    }
  };
  private async shift() {
    if (this.busy) return;
    this.busy=true;
    let next = otherDimension(this.dimension,Math.floor(Math.random()*(shiftDimensions.length-1)));
    const proposal = this.session?.decision;
    if (this.session) {
      try {
        const r=await fetch('/api/session/'+this.session.playerId+'/advance', { method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({ eventId:this.session.eventId, energy:this.energy, survivalSeconds:this.elapsed }), signal:AbortSignal.timeout(9000) });
        if (!r.ok) throw new Error('Session unavailable');
        const s: Session=await r.json();
        if (s.eventId===this.session.eventId) {
          this.deadline=performance.now()+Math.max(500,s.scheduledAt-s.serverNow); this.busy=false; return;
        }
        next=s.dimension; this.session=s; this.source=s.source;
        this.deadline=performance.now()+s.scheduledAt-s.serverNow;
      } catch {
        this.session=null; this.source='offline'; this.deadline=performance.now()+35000;
      }
    } else this.deadline=performance.now()+ (25+Math.random()*30)*1000;
    if (this.disposed || this.ended) { this.busy=false; return; }
    if(!await this.applyDimension(next,proposal) && !this.disposed) this.retry={dimension:next,proposal,at:performance.now()+2000};
    this.busy=false;
  }
  private async applyDimension(next: Dimension, proposal?: Decision) {
    if(this.preparing===next || this.disposed) return false;
    const request=++this.preparation;
    this.preparing=next;
    const cancelled=()=>this.disposed || request!==this.preparation;
    let world:THREE.Group|null=null, physics:ExplorerPhysics|undefined;
    try {
      const eco=this.ecosystems[next] ??= createEcosystem(this.seed,next);
      world=await prepareWorld(next,this.seed,eco,cancelled);
      if(!world || cancelled()) {if(world) disposeGroup(world); return false;}
      const dest=destinationPlacement(this.position.x,this.position.y,this.position.z,this.dimension,next,this.seed);
      if(this.rival) {
        const p=this.rival.room.players.find(p=>p.id===this.rival!.playerId);
        if(p?.dimension===next) {dest.x=p.x;dest.z=p.z;dest.y=p.y ?? height(p.x,p.z,next,this.seed)+.08;}
      }
      const feet=new THREE.Vector3(dest.x,dest.y,dest.z);
      physics=new ExplorerPhysics((world.children[0] as THREE.Mesh).geometry,feet,this.seed,next,this.elapsed);
      // Commit only after the destination mesh and collision world both exist.
      this.scene.remove(this.world); disposeGroup(this.world); this.physics.free();
      this.dimension=next; this.features=realmFeatures(next,this.seed);
      this.modifiers=proposal?.nextDimension===next ? proposal.modifiers : {gravity:1,friction:next==='NIFLHEIM' ? .25 : .85,hazardIntensity:.75};
      this.world=world; this.physics=physics; this.position.copy(feet); this.scene.add(world);
    } catch(error) {
      if(world) disposeGroup(world);
      physics?.free(); console.warn('Realm preparation failed',error);
      return false;
    } finally {if(request===this.preparation) this.preparing=null;}
    this.applyAtmosphere();
    worldAudio.transition(next);
    this.beacon.update(next,performance.now()*.001,this.seed);
    if(this.rival?.room.mode==='last-standing') this.shelters.update(next,this.seed);
    this.particles.visible=proposal?.globalEvent !== 'NONE' || !['MUSPELHEIM','NIFLHEIM'].includes(next);
    this.vertical=0; this.grounded=false;
    this.shiftUntil=performance.now()+(this.reduced ? 250 : 1100); this.graceUntil=performance.now()+3500;
    return true;
  }
  private syncRival(now:number,dt:number) {
    const link=this.rival!;
    const p=link.room.players.find(player=>player.id===link.playerId);
    if(!p) return;
    this.elapsed=link.room.startedAt ? Math.max(0,(link.room.serverNow-link.room.startedAt)/1000) : 0;
    if(link.room.mode==='last-standing') this.shelters.setPhase(this.elapsed);
    this.deadline=now+Math.max(0,p.scheduledAt-link.room.serverNow);
    if(p.dimension!==this.dimension) {void this.applyDimension(p.dimension); return;}
    this.modifiers=p.modifiers;
    this.particles.visible=p.globalEvent!=='NONE' || !['MUSPELHEIM','NIFLHEIM'].includes(p.dimension);
    const error=Math.hypot(p.x-this.position.x,p.z-this.position.z);
    const blend=error>3 ? 1 : 1-Math.exp(-10*dt);
    this.position.x+=(p.x-this.position.x)*blend;
    this.position.z+=(p.z-this.position.z)*blend;
    if(p.y!==undefined) this.position.y+=(p.y-this.position.y)*blend;
    this.health=p.health; this.energy=p.energy;
    this.stamina=p.stamina; this.bodyTemperature=p.temperature;
    for(const depleted of p.depletedPlants ?? []) {
      const plant=this.ecosystem.plants[depleted.index];
      if(plant && depleted.readyAt>plant.readyAt) {plant.readyAt=depleted.readyAt; plant.growth=.2;}
    }
    this.gatherNotice=p.gatherNotice ?? ''; this.noticeUntil=this.gatherNotice ? now+500 : 0;
    if(this.dimension==='MUSPELHEIM') for(const gem of this.gems.children) {
      if(p.collected.includes(gem.userData.index) && !this.collected.has(gem.userData.index))
        this.bursts.emit(gem.position.x,gem.position.y,gem.position.z);
    }
    this.collected=new Set(p.collected); this.discovered=new Set(p.discoveries);
    for(const gem of this.gems.children) gem.visible=!this.collected.has(gem.userData.index) &&
      (link.room.mode!=='last-standing' || gem.userData.index<standingRules.resourceCount);
    this.extraction={progress:p.extractionProgress,status:p.extractionStatus};
    this.score=this.energy*scoring.energy+this.discovered.size*scoring.discovery+Math.floor(this.elapsed);
    if(p.outcome!=='active' || link.room.status==='ended') {
      this.finish(p.outcome==='extracted' || p.outcome==='winner' || p.outcome==='draw' ? p.outcome : 'defeated');
    }
  }
  private finish(outcome: Outcome) {
    if (this.ended) return;
    this.ended=true;
    const extractedEnergy=outcome==='extracted' ? this.energy : 0;
    const survivalSeconds=Math.floor(this.elapsed);
    this.score=extractedEnergy*scoring.energy + this.discovered.size*scoring.discovery + survivalSeconds*scoring.survivalSecond;
    this.result={runId:this.runId,outcome,extractedEnergy,carriedEnergy:this.energy,
      discoveries:this.discovered.size,survivalSeconds,score:this.score};
    this.keys.clear();
  }
  private tick = (now: number) => {
    if (this.disposed) return;
    const dt=this.previous ? Math.min((now-this.previous)/1000,.05) : 0; this.previous=now;
    this.accumulator=Math.min(.1,this.accumulator+dt);
    while(this.accumulator>=PHYSICS_STEP) {
    this.accumulator-=PHYSICS_STEP;
    this.simulate(PHYSICS_STEP,now);
    }
    this.renderFrame(now,dt);
  };
  private simulate(dt:number,now:number) {
    if (!this.ended) {
      if(this.retry && now>=this.retry.at && !this.preparing) {
        const retry=this.retry; this.retry=null;
        void this.applyDimension(retry.dimension,retry.proposal).then(ok=>{
          if(!ok && !this.disposed) this.retry={...retry,at:performance.now()+2000};
        });
      }
      if(this.returningUntil) {
        if(!Number.isFinite(this.returningUntil)) return;
        this.elapsed+=dt;
        const down=(...codes:string[])=>codes.some(k=>this.keys.has(k));
        const f=Number(down('KeyW','ArrowUp'))-Number(down('KeyS','ArrowDown'));
        const r=Number(down('KeyD'))-Number(down('KeyA'));
        if(down('ArrowLeft')) this.yaw+=dt*1.8;
        if(down('ArrowRight')) this.yaw-=dt*1.8;
        const dir=new THREE.Vector3(r*Math.cos(this.yaw)-f*Math.sin(this.yaw),0,-r*Math.sin(this.yaw)-f*Math.cos(this.yaw));
        if(dir.lengthSq()>1) dir.normalize();
        dir.multiplyScalar(5*dt);
        if(down('Space') && this.grounded) this.vertical=7;
        this.vertical-=18*dt;
        const before=this.position.clone();
        this.grounded=this.physics.move(this.position,{x:dir.x,y:this.vertical*dt,z:dir.z});
        if(this.grounded && this.vertical<0) this.vertical=0;
        this.visualVelocity.copy(this.position).sub(before).multiplyScalar(1/dt);
        advanceEcosystem(this.ecosystem,this.elapsed,this.position);
        if(now>=this.returningUntil) this.finish('extracted');
        return;
      }
      if(this.rival && this.preparing) {this.syncRival(now,dt); return;}
      this.elapsed+=dt;
      if (!this.rival && now>=this.deadline && !this.busy) void this.shift();
      const down=(...codes: string[]) => codes.some(k=>this.keys.has(k));
      this.physics.updatePlatform(this.elapsed,this.position);
      if (down('ArrowLeft')) this.yaw+=dt*1.8;
      if (down('ArrowRight')) this.yaw-=dt*1.8;
      const f=Number(down('KeyW','ArrowUp'))-Number(down('KeyS','ArrowDown'));
      const r=Number(down('KeyD'))-Number(down('KeyA'));
      const dir=new THREE.Vector3(r*Math.cos(this.yaw)-f*Math.sin(this.yaw),0,-r*Math.sin(this.yaw)-f*Math.cos(this.yaw));
      if (dir.lengthSq()>1) dir.normalize();
      const swimming=inWater(this.position.x,this.position.z,this.dimension,this.seed) && this.position.y<waterLevel-.35;
      const running=down('ShiftLeft','ShiftRight') && this.stamina>5;
      const speed=(running ? 8 : 5)*(swimming ? .55 : 1);
      this.rivalInput={x:dir.x,z:dir.z,run:running,extracting:down('KeyE'),gather:down('KeyR'),jump:down('Space')};
      const profile=realmPhysics[this.dimension];
      const weather=weatherAt(this.dimension,this.elapsed,this.seed);
      const traction=this.modifiers.friction*profile.traction*surfaceTraction(this.dimension,this.position.x,this.position.z,this.seed);
      this.velocity.lerp(dir.multiplyScalar(speed),1-Math.exp(-traction*dt));
      this.velocity.x+=(profile.windX*(1+weather.wind)+featureWind(this.features,this.elapsed,this.position.x,this.position.z))*dt;
      this.velocity.z+=profile.windZ*(1+weather.wind)*dt;
      if(swimming) {
        // Buoyancy brings the explorer's shoulders toward the surface.
        const target=waterLevel-1.25+(down('Space') ? .8 : 0);
        this.vertical=THREE.MathUtils.clamp((target-this.position.y)*4,-3,3);
      } else {
        if (down('Space') && this.grounded) { this.vertical=7; this.grounded=false; }
        this.vertical-=18*this.modifiers.gravity*profile.gravity*dt;
      }
      const dx=THREE.MathUtils.clamp(this.position.x+this.velocity.x*dt,-EXTENT+5,EXTENT-5)-this.position.x;
      const dz=THREE.MathUtils.clamp(this.position.z+this.velocity.z*dt,-EXTENT+5,EXTENT-5)-this.position.z;
      const beforeX=this.position.x, beforeZ=this.position.z;
      this.grounded=this.physics.move(this.position,{x:dx,y:this.vertical*dt,z:dz});
      this.visualVelocity.set((this.position.x-beforeX)/Math.max(dt,.001),0,(this.position.z-beforeZ)/Math.max(dt,.001));
      if (this.grounded && this.vertical<0) this.vertical=0;
      if(this.rival) this.syncRival(now,dt);
      const previousHealth=this.health;
      if(!this.rival) {
      advanceEcosystem(this.ecosystem,this.elapsed,this.position);
      this.stamina=stepStamina(this.stamina,running && dir.lengthSq()>.1,swimming,dt);
      if(this.dimension!=='MIDGARD' && down('KeyR') && !this.gatherHeld) {
        const gathered=harvestPlant(this.ecosystem,this.position.x,this.position.z,this.elapsed);
        if(gathered) {this.health=Math.min(100,this.health+12);this.stamina=Math.min(100,this.stamina+25);}
        if(gathered) worldAudio.cue('discovery',this.dimension);
        this.gatherNotice=gathered ? realmLife[this.dimension].plant+' gathered · health and stamina restored' : 'No ripe plants nearby';
        this.noticeUntil=now+2200;
      }
      this.gatherHeld=down('KeyR');
      this.bodyTemperature=stepTemperature(this.bodyTemperature,this.position.x,this.position.z,this.dimension,dt,this.seed);
      if(now>this.graceUntil) this.health=Math.max(0,this.health-temperatureDamage(this.bodyTemperature,dt));
      if(now>this.graceUntil) this.health=Math.max(0,this.health-rockfallDamage(this.dimension,this.elapsed,this.seed,this.position.x,this.position.y,this.position.z,dt));
      if(now>this.graceUntil) this.health=Math.max(0,this.health-fireDamage(this.dimension,this.elapsed,this.seed,this.position.x,this.position.z,dt));
      if(now>this.graceUntil) this.health=Math.max(0,this.health-featureDamage(this.features,this.elapsed,this.position.x,this.position.z,dt));
      if(now>this.graceUntil) this.health=Math.max(0,this.health-creatureDamage(this.ecosystem,this.position.x,this.position.z,dt));
      if(now>this.graceUntil) this.health=Math.max(0,this.health-lavaDamage(this.dimension,this.position.x,this.position.z,this.seed,dt)*this.modifiers.hazardIntensity);
      if (now>this.graceUntil && hazards.some(h=>Math.hypot(this.position.x-h.x,this.position.z-h.z)<h.r*.85)) {
        this.health=Math.max(0,this.health-dt*(this.dimension==='MUSPELHEIM' ? 12 : 8)*this.modifiers.hazardIntensity);
      }
      for(let i=0;i<landmarks.length;i++) {
        const p=landmarks[i];
        if(Math.hypot(this.position.x-p.x,this.position.z-p.z)<10 && !this.discovered.has(i)) {
          this.discovered.add(i);worldAudio.cue('discovery',this.dimension,p.x,height(p.x,p.z,this.dimension,this.seed),p.z);
        }
      }
      this.score=Math.floor(this.elapsed)*scoring.survivalSecond + this.energy*scoring.energy + this.discovered.size*scoring.discovery;
      for (const gem of this.gems.children) {
        const {x,z,index}=gem.userData as {x:number;z:number;index:number};
        gem.position.set(x,height(x,z,this.dimension,this.seed)+1.25+Math.sin(now*.002+index)*.2,z);
        gem.rotation.y=now*.0015;
        if(this.dimension==='MUSPELHEIM') gem.scale.setScalar(1+Math.sin(now*.003+index)*.09);
        if (!this.collected.has(index) && Math.hypot(x-this.position.x,z-this.position.z)<1.65) {
          this.collected.add(index); this.energy++; gem.visible=false;worldAudio.cue('discovery',this.dimension);
          if(this.dimension==='MUSPELHEIM') this.bursts.emit(gem.position.x,gem.position.y,gem.position.z);
        }
      }
      const inRange=Math.hypot(this.position.x-extractionRules.x,this.position.z-extractionRules.z)<=extractionRules.radius;
      const wasCharging=this.extraction.status==='charging';
      this.extraction=advanceExtraction(this.extraction,{dt,inRange,held:down('KeyE'),
        damaged:this.health<previousHealth,shifted:now<this.shiftUntil,energy:this.energy});
      if (wasCharging && this.extraction.status==='interrupted') this.interruptedUntil=now+1800;
      if (this.health<=0) this.finish('defeated');
      else if(this.extraction.status==='complete') {
        if(!this.rival) {
          this.returningUntil=Infinity;
          void this.applyDimension('MIDGARD').then(ok=>{
            if(!ok) {this.returningUntil=0; return;}
            this.returningUntil=performance.now()+4500;
            this.beacon.root.visible=false; this.gems.visible=false; this.particles.visible=false;
            this.velocity.set(0,0,0); this.vertical=0;
          });
        } else this.finish('extracted');
      }
      }
    }
  }
  private renderFrame(now:number,dt:number) {
    this.bursts.update(dt);
    const nearby=this.ecosystem.animals.find(a=>a.state!=='dead' && Math.hypot(a.x-this.position.x,a.z-this.position.z)<22);
    worldAudio.update(this.dimension,this.elapsed,this.position.x,this.position.y,this.position.z,this.yaw,
      this.grounded && this.visualVelocity.lengthSq()>1,this.seed,nearby);
    const weather=this.world.userData.updateLiving?.(this.elapsed,this.position);
    this.world.userData.updateFeatures?.(this.elapsed);
    this.world.userData.updateMuspelheim?.(this.elapsed,this.position);
    this.sky.update(this.elapsed);
    const daylight=this.dimension==='VANAHEIM' || this.dimension==='MIDGARD' ? .72+.28*Math.cos(this.elapsed*Math.PI/90) :
      this.dimension==='HELHEIM' ? .7+.1*Math.cos(this.elapsed*Math.PI/90) : 1;
    this.light.intensity=2*daylight; this.ambient.intensity=1.6*(.8+.2*daylight);
    if(weather && this.scene.fog instanceof THREE.FogExp2)
      this.scene.fog.density=visuals[this.dimension].fog/weather.visibility;
    this.beacon.update(this.dimension,now*.001,this.seed);
    this.world.userData.updateRiver?.(now*.001);
    this.avatar.position.copy(this.position); this.avatar.rotation.y=this.yaw;
    const cos=Math.cos(this.yaw),sin=Math.sin(this.yaw);
    this.explorer.animate({time:now*.001,
      velocityX:cos*this.visualVelocity.x-sin*this.visualVelocity.z,
      velocityZ:sin*this.visualVelocity.x+cos*this.visualVelocity.z,grounded:this.grounded,
      ground:(x,z)=>this.grounded ? this.physics.groundOffset(
        this.position.x+cos*x+sin*z,this.position.z-sin*x+cos*z,this.position.y) : 0});
    const target=this.position.clone().add(new THREE.Vector3(0,1.35,0));
    const mapView=this.view==='top' || this.view==='isometric';
    const activeCamera=mapView ? this.mapCamera : this.camera;
    this.renderPass.camera=activeCamera;
    this.avatar.visible=this.view!=='first';
    if(this.view==='first') {
      const eye=this.position.clone().add(new THREE.Vector3(0,1.55,0));
      const forward=new THREE.Vector3(-sin*Math.cos(this.pitch),-Math.sin(this.pitch),-cos*Math.cos(this.pitch));
      this.camera.position.copy(eye); this.camera.lookAt(eye.clone().add(forward));
    } else if(mapView) {
      this.mapCamera.zoom=1/this.zoom; this.mapCamera.updateProjectionMatrix();
      const offset=this.view==='top' ? new THREE.Vector3(sin*.05,35,cos*.05) :
        new THREE.Vector3((sin+cos)*20,28,(cos-sin)*20);
      const cam=target.clone().add(offset);
      if(this.viewChanged) this.mapCamera.position.copy(cam);
      else this.mapCamera.position.lerp(cam,1-Math.exp(-10*dt));
      this.mapCamera.lookAt(target);
    } else {
      const distance=(this.view==='wide' ? 10 : this.view==='shoulder' ? 3.6 : 5.7)*this.zoom;
      const offset=new THREE.Vector3(sin*Math.cos(this.pitch)*distance,Math.sin(this.pitch)*distance+1.1,cos*Math.cos(this.pitch)*distance);
      if(this.view==='front') {offset.x*=-1;offset.z*=-1;}
      if(this.view==='side') {offset.x=cos*distance;offset.z=-sin*distance;}
      if(this.view==='shoulder') offset.add(new THREE.Vector3(cos,0,-sin).multiplyScalar(.8));
      const cam=target.clone().add(offset);
      cam.y=Math.max(cam.y,height(cam.x,cam.z,this.dimension,this.seed)+.7);
      const safeDistance=this.physics.cameraDistance(target,cam), ray=cam.clone().sub(target);
      if(ray.length()>safeDistance) cam.copy(target).add(ray.setLength(safeDistance));
      if(this.viewChanged) this.camera.position.copy(cam);
      else this.camera.position.lerp(cam,1-Math.exp(-12*dt));
      this.camera.position.y=Math.max(this.camera.position.y,height(this.camera.position.x,this.camera.position.z,this.dimension,this.seed)+.65);
      const actualRay=this.camera.position.clone().sub(target), actualDistance=this.physics.cameraDistance(target,this.camera.position);
      if(actualRay.length()>actualDistance) this.camera.position.copy(target).add(actualRay.setLength(actualDistance));
      this.camera.lookAt(target);
    }
    this.viewChanged=false;
    this.sky.dome.position.copy(activeCamera.position);
    this.light.target.position.copy(this.position);
    this.light.position.copy(this.position).add(new THREE.Vector3(35,65,-35));
    this.rim.target.position.copy(this.position);
    this.rim.position.copy(this.position).add(new THREE.Vector3(-25,22,18));
    this.particles.visible=this.dimension!=='MUSPELHEIM' && this.particles.visible;
    if (!this.reduced) this.particles.rotation.y=Math.sin(now*.0001)*.12;
    if(this.dimension==='MUSPELHEIM' && this.selective && !this.reduced) {
      const distance=Math.abs(this.position.x-riverX(this.position.z,this.dimension,this.seed))-riverWidth(this.position.z,this.dimension,this.seed);
      this.selective.draw(activeCamera,this.elapsed,Math.max(0,1-distance/22)*realmConfigs[this.dimension].colorGrade.heat);
    }
    else if (this.reduced) this.renderer.render(this.scene,activeCamera);
    else this.composer.render();
    if (now-this.lastHud>100) {
      this.lastHud=now;
      this.update({dimension:this.dimension,health:this.health,score:this.score,energy:this.energy,elapsed:this.elapsed,
        view:this.view,returning:Number.isFinite(this.returningUntil) && !!this.returningUntil && !this.ended,stamina:this.stamina,temperature:this.bodyTemperature,gatherNotice:now<this.noticeUntil ? this.gatherNotice :
          this.dimension!=='MIDGARD' && nearbyHerb(this.ecosystem,this.position.x,this.position.z,this.elapsed) ? 'R / Gather '+realmLife[this.dimension].plant : '',
        remaining:Math.max(0,(this.deadline-now)/1000),source:this.source,warning:false,
        shifting:now<this.shiftUntil,ended:this.ended,discoveries:this.discovered.size,
        extractionDistance:Math.hypot(this.position.x-extractionRules.x,this.position.z-extractionRules.z),
        extractionProgress:this.extraction.progress,
        extractionStatus:this.extraction.status==='idle' && now<this.interruptedUntil ? 'interrupted' : this.extraction.status,
        result:this.result});
    }
    this.frame=requestAnimationFrame(this.tick);
  }
  getInput(): RivalInput { return this.ended ? {x:0,z:0,run:false,extracting:false} : this.rivalInput; }
  dispose() {
    this.disposed=true; this.preparation++; cancelAnimationFrame(this.frame); this.resizeObserver.disconnect();
    worldAudio.stop();
    window.removeEventListener('keydown',this.keydown); window.removeEventListener('keyup',this.keyup);
    window.removeEventListener('blur',this.blur); window.removeEventListener('pointermove',this.move);
    this.host.removeEventListener('wheel',this.wheel);
    this.host.removeEventListener('pointerdown',this.down); window.removeEventListener('pointerup',this.up);
    if (document.pointerLockElement===this.renderer.domElement) document.exitPointerLock();
    this.physics.free(); this.composer.dispose(); this.selective?.dispose(); this.explorer.dispose();
    disposeGroup(this.scene); this.renderer.dispose(); this.renderer.domElement.remove();
  }
}
