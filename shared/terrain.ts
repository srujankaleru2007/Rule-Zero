import type { Dimension } from './contracts.js';

export const waterLevel=-1.8;
export const terrainExtent=110;
export const terrainSegments=224;
// A traversable trail through the Vanaheim woodland, shared by placement and shading.
export function forestTrailX(z:number) {
  return -4+4*Math.sin(z*.05)+2*Math.sin(z*.11);
}
export function forestTrailDistance(x:number,z:number) {
  return Math.abs(x-forestTrailX(z));
}
function smooth(a:number,b:number,x:number) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t);
}
function hash(x:number,z:number,seed:number) {
  let h=Math.imul(x,374761393)^Math.imul(z,668265263)^seed;
  h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(x:number,z:number,seed:number) {
  const ix=Math.floor(x),iz=Math.floor(z),u=smooth(0,1,x-ix),v=smooth(0,1,z-iz);
  const a=hash(ix,iz,seed)*(1-u)+hash(ix+1,iz,seed)*u;
  const b=hash(ix,iz+1,seed)*(1-u)+hash(ix+1,iz+1,seed)*u;
  return (a*(1-v)+b*v)*2-1;
}
function fbm(x:number,z:number,seed:number) {
  return noise(x,z,seed)*.58+noise(x*2.07+17,z*2.07-9,seed)*.27+noise(x*4.19-4,z*4.19+12,seed)*.15;
}
function peak(x:number,z:number,cx:number,cz:number,rx:number,rz:number) {
  return Math.max(0,1-Math.hypot((x-cx)/rx,(z-cz)/rz));
}
// The coordinate grid is shared. Each realm has its own drainage and landforms.
export function riverX(z:number,d:Dimension='VANAHEIM',seed=0) {
  const phase=(seed>>>0)%101*.013;
  switch(d) {
    case 'MUSPELHEIM': return 25+7*Math.sin(z*.061+phase)+3*Math.sin(z*.13);
    case 'NIFLHEIM': return 13+13*Math.sin(z*.027+phase)-4*Math.sin(z*.075);
    case 'NIDAVELLIR': return 32+6*Math.sin(z*.035+phase)+2*Math.sin(z*.11);
    case 'JOTUNHEIM': return 22+15*Math.sin(z*.022+phase);
    case 'HELHEIM': return 8+16*Math.sin(z*.035+phase);
    case 'ASGARD': return 30+11*Math.sin(z*.03+phase);
    case 'ALFHEIM': return 20+12*Math.sin(z*.045+phase);
    case 'MIDGARD': return 26+9*Math.sin(z*.033+phase)+3*Math.sin(z*.07);
    default: return 28+10*Math.sin(z*.043+phase);
  }
}
export function riverWidth(z:number,d:Dimension='VANAHEIM',seed=0) {
  const base=d==='NIFLHEIM'?6.5:d==='MUSPELHEIM'?3.2:d==='JOTUNHEIM'?4.5:4;
  return base*(1+.18*Math.sin(z*.071+(seed>>>0)%17));
}
export function riverDistance(x:number,z:number,d:Dimension='VANAHEIM',seed=0) {
  return Math.abs(x-riverX(z,d,seed));
}
export function height(x:number,z:number,d:Dimension,seed=0) {
  const n=fbm(x*.045,z*.045,seed), fine=fbm(x*.16+31,z*.16-18,seed);
  const regional=1.1*Math.sin(x*.023)*Math.cos(z*.019);
  let land:number;
  switch(d) {
    case 'MUSPELHEIM': {
      const p=peak(x,z,-38,-30,48,42), q=peak(x,z,63,40,36,44);
      const crater=Math.max(0,1-Math.abs(p-.78)/.22);
      land=regional+22*crater+12*q*q+4*Math.pow(1-Math.abs(n),5)+fine*1.4-2;
      break;
    }
    case 'NIFLHEIM': {
      const ridge=1-Math.abs(fbm(x*.022+18,z*.065-9,seed));
      const shelf=smooth(.46,.78,fbm(x*.026-12,z*.024+6,seed));
      land=regional+15*Math.pow(ridge,5)+7*shelf+fine*.65-5;
      break;
    }
    case 'ASGARD':
      land=regional+7*fbm(x*.018+22,z*.018-4,seed)+Math.floor(n*4)*.8+fine*.35+2; break;
    case 'HELHEIM': {
      const r=Math.hypot(x-10,z+30);
      land=regional+4*n+3*Math.sin(r*.19)*Math.exp(-r*.015)+fine*.8-2; break;
    }
    case 'MIDGARD':
      land=regional+3*fbm(x*.025+5,z*.025,seed)+.45*n+fine*.15; break;
    case 'ALFHEIM':
      land=regional+6*fbm(x*.022+12,z*.022-7,seed)+1.2*n+fine*.35; break;
    case 'VANAHEIM':
      land=regional+6*fbm(x*.025-6,z*.025+21,seed)+1.4*n+fine*.5; break;
    case 'NIDAVELLIR':
      land=regional+Math.floor(fbm(x*.035-15,z*.035+8,seed)*8)/1.6+2.4*Math.abs(n)+fine*.55; break;
    case 'JOTUNHEIM':
      land=regional+20*Math.pow(1-Math.abs(fbm(x*.026-8,z*.032+3,seed)),4)+fine*1.7-7; break;
    default: {
      const r=Math.hypot(x+25,z-12);
      land=regional+4.8*n+3.2*Math.cos(r*.24)*Math.exp(-r*.012)+fine*.8;
    }
  }
  const dist=riverDistance(x,z,d,seed), width=riverWidth(z,d,seed);
  const bed=d==='NIFLHEIM' ? waterLevel+.12 : waterLevel-(d==='MUSPELHEIM'?1.6:2.5)+.18*Math.sin(z*.19);
  const bank=Math.max(land,waterLevel+.65);
  const channel=bed+(bank-bed)*smooth(width*.65,width+2.2,dist);
  return channel+(land-channel)*smooth(width+2.5,width+7,dist);
}

// Match the two triangles in Three's PlaneGeometry for safe placement on the
// rendered and collidable surface, including steep river banks.
export function terrainSurfaceHeight(x:number,z:number,d:Dimension,seed=0) {
  const step=terrainExtent*2/terrainSegments;
  const gx=Math.max(0,Math.min(terrainSegments-1e-8,(x+terrainExtent)/step));
  const gz=Math.max(0,Math.min(terrainSegments-1e-8,(z+terrainExtent)/step));
  const ix=Math.floor(gx), iz=Math.floor(gz), u=gx-ix, v=gz-iz;
  const xx=ix*step-terrainExtent, zz=iz*step-terrainExtent;
  const b=height(xx,zz+step,d,seed), c=height(xx+step,zz,d,seed);
  if(u+v<=1) return height(xx,zz,d,seed)*(1-u-v)+c*u+b*v;
  return height(xx+step,zz+step,d,seed)*(u+v-1)+c*(1-v)+b*(1-u);
}
