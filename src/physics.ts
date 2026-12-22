import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { solidGeometry, solidMatrix } from './world';
import { solidLayout } from '../shared/geography';
import type { Dimension } from '../shared/contracts';
import { platformAt, onPlatform } from '../shared/platforms';

let ready: Promise<void> | undefined;
export function initPhysics() { return ready ??= RAPIER.init(); }

export class ExplorerPhysics {
  private world = new RAPIER.World({x:0,y:-18,z:0});
  private body: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  private platform?:RAPIER.Collider;
  private platformTime=0;
  constructor(terrain: THREE.BufferGeometry, feet: THREE.Vector3, private seed=42, private dimension:Dimension='MUSPELHEIM',time=0) {
    const vertices = new Float32Array(terrain.getAttribute('position').array);
    const indices = new Uint32Array(terrain.getIndex()!.array);
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices));
    const shapes={
      rock:solidGeometry('rock'),spire:solidGeometry('spire'),
      pillar:solidGeometry('pillar'),beam:solidGeometry('beam'),trunk:solidGeometry('trunk'),building:solidGeometry('building')
    };
    for(const solid of solidLayout(seed,dimension)) {
      const geo=shapes[solid.shape].clone().applyMatrix4(solidMatrix(solid,dimension,seed));
      const hull=RAPIER.ColliderDesc.convexHull(new Float32Array(geo.getAttribute('position').array));
      if(hull) this.world.createCollider(hull);
      geo.dispose();
    }
    Object.values(shapes).forEach(g=>g.dispose());
    this.platformTime=time;
    const platform=platformAt(dimension,time,seed);
    if(platform) this.platform=this.world.createCollider(RAPIER.ColliderDesc.cuboid(platform.halfX,platform.halfY,platform.halfZ)
      .setTranslation(platform.x,platform.y,platform.z));
    this.body=this.world.createCollider(RAPIER.ColliderDesc.capsule(.55,.3).setTranslation(feet.x,feet.y+.85,feet.z));
    this.controller=this.world.createCharacterController(.03);
    this.controller.setMaxSlopeClimbAngle(Math.PI/3);
    this.controller.setMinSlopeSlideAngle(Math.PI/3);
    this.controller.enableAutostep(.35,.25,true);
    this.controller.enableSnapToGround(.3);
    this.world.step();
  }
  updatePlatform(time:number,feet:THREE.Vector3) {
    if(!this.platform) return;
    const prev=platformAt(this.dimension,this.platformTime,this.seed), next=platformAt(this.dimension,time,this.seed);
    this.platformTime=time;
    if(!prev || !next) return;
    if(onPlatform(prev,feet.x,feet.z,feet.y)) {feet.x+=next.x-prev.x;feet.y+=next.y-prev.y;}
    this.platform.setTranslation({x:next.x,y:next.y,z:next.z}); this.world.step();
  }
  move(feet: THREE.Vector3, delta: {x:number;y:number;z:number}) {
    this.body.setTranslation({x:feet.x,y:feet.y+.85,z:feet.z});
    this.controller.computeColliderMovement(this.body,delta);
    const m=this.controller.computedMovement();
    feet.x+=m.x; feet.y+=m.y; feet.z+=m.z;
    const grounded=this.controller.computedGrounded();
    this.body.setTranslation({x:feet.x,y:feet.y+.85,z:feet.z});
    this.world.step();
    return grounded;
  }
  cameraDistance(origin: THREE.Vector3, destination: THREE.Vector3) {
    const direction=destination.clone().sub(origin);
    const length=direction.length();
    if (length<.01) return 0;
    direction.normalize();
    const hit=this.world.castRay(new RAPIER.Ray(origin,direction),length,true,undefined,undefined,this.body);
    return hit ? Math.max(.35,hit.timeOfImpact-.25) : length;
  }

  groundOffset(x:number,z:number,feetY:number) {
    const origin={x,y:feetY+1,z};
    const hit=this.world.castRay(new RAPIER.Ray(origin,{x:0,y:-1,z:0}),3,true,undefined,undefined,this.body);
    return hit ? Math.max(-.45,Math.min(.45,1-hit.timeOfImpact)) : 0;
  }
  free() { this.world.free(); }
}
