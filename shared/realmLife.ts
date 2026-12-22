import type { Dimension } from './contracts.js';

export type LifeProfile={plant:string;grazer:string;predator:string;foliage:number;animal:number;predatorColor:number;growth:number;population:number};
export const realmLife:Record<Dimension,LifeProfile>={
  VANAHEIM:{plant:'Forest herb',grazer:'Moss deer',predator:'Wood stalker',foliage:0x91b975,animal:0x987d58,predatorColor:0x544b48,growth:1,population:12},
  MUSPELHEIM:{plant:'Ash bloom',grazer:'Cinder grazer',predator:'Ember prowler',foliage:0xd57a42,animal:0x71504b,predatorColor:0x493234,growth:.55,population:8},
  NIFLHEIM:{plant:'Frost moss',grazer:'Snow grazer',predator:'Rime stalker',foliage:0x9ec8d8,animal:0xb2c5ce,predatorColor:0x60788d,growth:.45,population:10},
  ASGARD:{plant:'Sun frond',grazer:'Cloud grazer',predator:'Sky stalker',foliage:0xdcc47c,animal:0xd2b77d,predatorColor:0x897451,growth:.9,population:10},
  JOTUNHEIM:{plant:'Stone lichen',grazer:'Highland grazer',predator:'Crag stalker',foliage:0x829887,animal:0x786f65,predatorColor:0x4d5357,growth:.5,population:8},
  ALFHEIM:{plant:'Crystal bloom',grazer:'Glimmer grazer',predator:'Prism stalker',foliage:0x9c9cdb,animal:0xb9b6dd,predatorColor:0x6e669a,growth:1.1,population:12},
  NIDAVELLIR:{plant:'Mineral fungus',grazer:'Forge grazer',predator:'Iron stalker',foliage:0xb39a68,animal:0x8b7866,predatorColor:0x544c48,growth:.65,population:8},
  HELHEIM:{plant:'Wraith fungus',grazer:'Mist grazer',predator:'Shade stalker',foliage:0x75afa2,animal:0x819f9a,predatorColor:0x485c60,growth:.7,population:10},
  MIDGARD:{plant:'Wild herb',grazer:'Deer',predator:'Fox',foliage:0x83a665,animal:0x947451,predatorColor:0xa16a42,growth:1,population:10},
  VOID:{plant:'Void growth',grazer:'Void grazer',predator:'Void stalker',foliage:0x9979bc,animal:0x80669c,predatorColor:0x514568,growth:.7,population:8}
};
export const realmBehaviour:Record<Dimension,{pace:number;herd:number;nightActive:boolean;territorial:boolean}>={
  VANAHEIM:{pace:1,herd:.5,nightActive:false,territorial:false},
  MUSPELHEIM:{pace:1.1,herd:.15,nightActive:false,territorial:true},
  NIFLHEIM:{pace:.8,herd:.7,nightActive:false,territorial:true},
  ASGARD:{pace:1.25,herd:.35,nightActive:false,territorial:false},
  JOTUNHEIM:{pace:.65,herd:.8,nightActive:false,territorial:true},
  ALFHEIM:{pace:1.15,herd:.45,nightActive:false,territorial:false},
  NIDAVELLIR:{pace:.75,herd:.2,nightActive:false,territorial:true},
  HELHEIM:{pace:.85,herd:.1,nightActive:true,territorial:false},
  MIDGARD:{pace:1,herd:.55,nightActive:false,territorial:false},
  VOID:{pace:1,herd:.2,nightActive:true,territorial:false}
};
