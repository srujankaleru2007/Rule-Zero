import * as THREE from 'three';

export function pickupBursts() {
  const slots=8,count=20,life=.8,positions=new Float32Array(slots*count*3);
  const geo=new THREE.BufferGeometry(), attr=new THREE.BufferAttribute(positions,3);
  geo.setAttribute('position',attr);
  const mat=new THREE.PointsMaterial({color:0x83f5d6,size:.12,transparent:true,opacity:.95,depthWrite:false});
  mat.userData.bloom=true;
  const points=new THREE.Points(geo,mat);points.frustumCulled=false;
  const pool=Array.from({length:slots},()=>({age:life,x:0,y:0,z:0}));
  let cursor=0;
  function emit(x:number,y:number,z:number) {
    const s=pool[cursor++%slots];s.age=0;s.x=x;s.y=y;s.z=z;
  }
  function update(dt:number) {
    for(let k=0;k<slots;k++) {
      const s=pool[k];s.age=Math.min(life,s.age+dt);
      for(let i=0;i<count;i++) {
        const j=(k*count+i)*3,a=i*2.39996+k, t=s.age, r=t*(1.3+(i%5)*.32);
        positions[j]=s.x+Math.cos(a)*r;
        positions[j+1]=s.age>=life?-1000:s.y+t*(1.5+(i%4)*.35)-t*t*2.2;
        positions[j+2]=s.z+Math.sin(a)*r;
      }
    }
    attr.needsUpdate=true;
  }
  update(0);return {points,emit,update};
}
