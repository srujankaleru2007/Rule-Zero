import type { Dimension } from '../shared/contracts';
import { visuals } from './dimensionVisuals';

export type RealmConfig={
  sky:{horizon:number;zenith:number;sun:number;smoke:number};
  fog:{color:number;density:number};
  lights:{key:number;ground:number;rim:number;exposure:number};
  ground:{low:number;high:number;rock:number;material:string};
  props:string[]; particles:{color:number;kind:string};
  landmark:string; hazardVisual:string; colorGrade:{exposure:number;heat:number};
};
const identities:Record<Dimension,{props:string[];ground:string;particles:string;landmark:string;hazard:string}>={
  MUSPELHEIM:{props:['basalt columns','obsidian','charred ruins'],ground:'fractured basalt',particles:'embers and ash',landmark:'fire giant',hazard:'molten lava'},
  NIFLHEIM:{props:['glaciers','ice spires'],ground:'snow and ice',particles:'snow',landmark:'glacier',hazard:'frozen channels'},
  ASGARD:{props:['golden terraces','pillars'],ground:'weathered stone',particles:'motes',landmark:'suspended citadel',hazard:'high winds'},
  JOTUNHEIM:{props:['colossal rocks','pillars'],ground:'mountain stone',particles:'storm',landmark:'giant formations',hazard:'rockfall'},
  VANAHEIM:{props:['trees','ferns'],ground:'moss and soil',particles:'pollen',landmark:'forest ruins',hazard:'river'},
  ALFHEIM:{props:['crystals','trees'],ground:'crystalline soil',particles:'light motes',landmark:'prism',hazard:'illusions'},
  NIDAVELLIR:{props:['machinery','pillars'],ground:'forge stone',particles:'sparks',landmark:'forge',hazard:'press'},
  HELHEIM:{props:['dead trees','ruins'],ground:'decayed stone',particles:'mist',landmark:'spectral ruins',hazard:'anomalies'},
  MIDGARD:{props:['trees','houses'],ground:'soil',particles:'rain',landmark:'settlement',hazard:'weather'},
  VOID:{props:['floating stone'],ground:'rift stone',particles:'motes',landmark:'rift',hazard:'rift'}
};
export const realmConfigs=Object.fromEntries((Object.keys(visuals) as Dimension[]).map(d=>{
  const v=visuals[d], id=identities[d], fire=d==='MUSPELHEIM';
  const config:RealmConfig={
    sky:{horizon:fire?0x804332:v.sky,zenith:fire?0x211b2a:v.zenith,sun:v.sun,smoke:fire?.9:0},
    fog:{color:fire?0x704137:v.sky,density:fire?.0058:v.fog},
    lights:{key:v.light,ground:v.ground,rim:fire?0x94b8ff:v.accent,exposure:1.2},
    ground:{low:fire?0x16171c:v.low,high:fire?0x39343b:v.high,rock:fire?0x27242c:v.rock,material:id.ground},
    props:id.props,particles:{color:v.particles,kind:id.particles},landmark:id.landmark,
    hazardVisual:id.hazard,colorGrade:{exposure:1.2,heat:fire?.55:0}
  };
  return [d,config];
})) as Record<Dimension,RealmConfig>;
