import * as THREE from 'three';

export type MotionFrame = {
  time:number; velocityX:number; velocityZ:number; grounded:boolean;
  ground:(localX:number,localZ:number)=>number;
};
export type Humanoid = {
  pelvis?:THREE.Object3D; spine?:THREE.Object3D; head?:THREE.Object3D;
  arms:THREE.Object3D[]; forearms:THREE.Object3D[];
  thighs:THREE.Object3D[]; shins:THREE.Object3D[]; feet:THREE.Object3D[];
};
const X=new THREE.Vector3(1,0,0);
function clamp(x:number,a:number,b:number) { return Math.max(a,Math.min(b,x)); }

// Solve each leg toward a planted or lifted ankle target in character space.
export function createLocomotion(body:Humanoid) {
  const nodes=[body.spine,body.head,...body.arms,...body.forearms,...body.thighs,...body.shins,...body.feet];
  const rest=new Map<THREE.Object3D,{local:THREE.Quaternion; world:THREE.Quaternion; pos:THREE.Vector3}>();
  for(const node of nodes) if(node) rest.set(node,{
    local:node.quaternion.clone(), world:node.getWorldQuaternion(new THREE.Quaternion()),
    pos:node.getWorldPosition(new THREE.Vector3())
  });
  function delta(node:THREE.Object3D|undefined,q:THREE.Quaternion) {
    if(!node) return;
    const r=rest.get(node)!;
    node.quaternion.copy(r.local).multiply(r.world.clone().invert().multiply(q).multiply(r.world));
  }
  function pos(node:THREE.Object3D) { return rest.get(node)!.pos; }
  const pelvisPosition=body.pelvis?.position.clone();
  const downLocal=new THREE.Vector3(0,-1,0);
  if(body.pelvis?.parent) {
    const parent=body.pelvis.parent;
    downLocal.copy(parent.worldToLocal(new THREE.Vector3(0,-1,0)))
      .sub(parent.worldToLocal(new THREE.Vector3(0,0,0)));
  }
  let phase=0, speed=0, lastTime=0, lean=0, roll=0, crouch=0;
  return (frame:MotionFrame)=>{
    const dt=lastTime ? clamp(frame.time-lastTime,0,.05) : 0;
    lastTime=frame.time;
    const targetSpeed=Math.hypot(frame.velocityX,frame.velocityZ);
    speed+=(targetSpeed-speed)*(1-Math.exp(-dt*9));
    phase=(phase+dt*(1.15+speed*.11)*Math.PI*2)%(Math.PI*2);
    const amount=clamp(speed/5,0,1), norm=Math.max(.1,targetSpeed);
    const vx=frame.velocityX/norm, vz=frame.velocityZ/norm;
    const slope=clamp((frame.ground(0,-.6)-frame.ground(0,.6))/1.2,-.85,.85);
    const cross=clamp((frame.ground(.5,0)-frame.ground(-.5,0)),-.7,.7);
    const blend=1-Math.exp(-dt*7);
    lean+=(-(.035+amount*.13+slope*.35)-lean)*blend;
    roll+=((-cross*.17+Math.sin(phase)*amount*.035)-roll)*blend;
    const desiredCrouch=.015+amount*.075+Math.abs(slope)*.025;
    crouch+=(desiredCrouch-crouch)*blend;
    if(body.pelvis && pelvisPosition) body.pelvis.position.copy(pelvisPosition).addScaledVector(downLocal,crouch);
    delta(body.spine,new THREE.Quaternion().setFromEuler(new THREE.Euler(lean,0,roll)));
    delta(body.head,new THREE.Quaternion().setFromEuler(new THREE.Euler(-lean*.35,Math.sin(frame.time*1.2)*.025,-roll*.3)));
    for(let i=0;i<2;i++) {
      const side=i===0?-1:1, wave=Math.sin(phase+i*Math.PI);
      const thigh=body.thighs[i], shin=body.shins[i], foot=body.feet[i];
      if(thigh && shin && foot) {
        const hip=pos(thigh), knee=pos(shin), ankle=pos(foot);
        const upper=knee.clone().sub(hip), lower=ankle.clone().sub(knee);
        const l1=upper.length(),l2=lower.length();
        if(l1>.01 && l2>.01) {
          const stride=wave*amount*Math.min(.46,(l1+l2)*.6);
          const x=ankle.x-hip.x+vx*stride, z=ankle.z-hip.z+vz*stride;
          const rise=frame.grounded ? clamp(frame.ground(ankle.x+vx*stride,ankle.z+vz*stride),-.3,.3) : 0;
          const lift=frame.grounded ? Math.max(0,Math.cos(phase+i*Math.PI))*amount*.18 : .12;
          const target=new THREE.Vector3(x,ankle.y-hip.y+rise+lift+crouch,z);
          const length=clamp(target.length(),Math.abs(l1-l2)+.02,(l1+l2)*.995);
          const direction=target.normalize();
          const pole=new THREE.Vector3(side*.06,0,-1);
          pole.addScaledVector(direction,-pole.dot(direction)).normalize();
          const cos=clamp((l1*l1+length*length-l2*l2)/(2*l1*length),-1,1);
          const kneeDir=direction.clone().multiplyScalar(cos).addScaledVector(pole,Math.sqrt(1-cos*cos));
          const ankleTarget=direction.clone().multiplyScalar(length);
          const shinDir=ankleTarget.sub(kneeDir.clone().multiplyScalar(l1)).normalize();
          const qHip=new THREE.Quaternion().setFromUnitVectors(upper.normalize(),kneeDir.normalize());
          const qShin=new THREE.Quaternion().setFromUnitVectors(lower.normalize(),shinDir);
          const qFoot=new THREE.Quaternion().setFromAxisAngle(X,frame.grounded ? Math.atan(slope) : -.15);
          delta(thigh,qHip);
          delta(shin,qHip.clone().invert().multiply(qShin));
          delta(foot,qShin.clone().invert().multiply(qFoot));
        }
      }
      const arm=body.arms[i], forearm=body.forearms[i];
      if(arm && forearm) {
        const down=pos(forearm).clone().sub(pos(arm)).normalize();
        const restDown=new THREE.Vector3(side*.19,-.98,.035).normalize();
        const lowerArm=new THREE.Quaternion().setFromUnitVectors(down,restDown);
        const swing=new THREE.Quaternion().setFromAxisAngle(X, wave*amount*.55*vz);
        const qArm=swing.multiply(lowerArm);
        delta(arm,qArm);
        const bend=new THREE.Quaternion().setFromAxisAngle(X,.22+amount*.12);
        delta(forearm,qArm.clone().invert().multiply(bend.multiply(qArm)));
      }
    }
  };
}
