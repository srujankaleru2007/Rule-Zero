export const characters=[
  {id:'explorer',name:'Explorer',file:'explorer.glb',rig:'static'},
  {id:'classic',name:'Classic Explorer',file:null,rig:'classic'},
  {id:'white',name:'White-haired',file:'white.glb',rig:'static'},
  {id:'mikey',name:'Mikey',file:'mikey.glb',rig:'native'},
  {id:'kelvin',name:'Kelvin',file:'kelvin.glb',rig:'native'},
  {id:'anime',name:'Anime Brawler',file:'anime.glb',rig:'static'},
  {id:'enterprise',name:'Enterprise',file:'enterprise.glb',rig:'static'}
] as const;
export type CharacterId=typeof characters[number]['id'];
export function characterById(id:string|null|undefined) {
  return characters.find(c=>c.id===id) ?? characters[0];
}
