import * as THREE from 'three';
import type { Dimension } from '../shared/contracts';

const textures=new Map<Dimension,THREE.DataTexture>();
const references=new Map<Dimension,number>();
export function retainTerrainDetail(d:Dimension) {
  const texture=terrainDetail(d);
  references.set(d,(references.get(d) ?? 0)+1);
  let released=false;
  return {texture,release(){
    if(released) return;
    released=true;
    const remaining=(references.get(d) ?? 1)-1;
    if(remaining>0) references.set(d,remaining);
    else {references.delete(d);textures.delete(d);texture.dispose();}
  }};
}
function hash(x:number,y:number,seed:number) {
  let h=Math.imul(x,374761393)^Math.imul(y,668265263)^seed;
  h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295;
}
export function terrainDetail(d:Dimension) {
  const cached=textures.get(d); if(cached) return cached;
  const size=256, data=new Uint8Array(size*size*4);
  const seed=[...d].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),17);
  function noise(x:number,y:number,n:number) {
    const ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
    const u=a*a*(3-2*a),v=b*b*(3-2*b);
    const sample=(xx:number,yy:number)=>hash((xx+n)%n,(yy+n)%n,seed);
    return (sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+
      (sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let value=0,weight=0;
    for(const [n,w] of [[4,.22],[8,.23],[16,.22],[32,.16],[64,.11],[128,.06]]) {
      value+=noise(x*n/size,y*n/size,n)*w; weight+=w;
    }
    const i=(y*size+x)*4;
    const c=Math.round(255*Math.max(0,Math.min(1,(value/weight-.5)*1.7+.73)));
    data[i]=data[i+1]=data[i+2]=c; data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(42,42); texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipMapLinearFilter; texture.generateMipmaps=true;
  texture.anisotropy=4; texture.needsUpdate=true; textures.set(d,texture);
  return texture;
}
