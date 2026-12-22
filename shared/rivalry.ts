import type { Dimension, Decision } from './contracts.js';
import type { ExtractionStatus } from './solo.js';

export const rivalryRules = { players:2, durationSeconds:180, inputTimeoutMs:600, reconnectGraceMs:15000 };
export type MatchMode = 'rivalry'|'last-standing';
export const standingRules = { durationSeconds:300, graceSeconds:20, bandSeconds:60, shelterRadius:8, resourceCount:12, heal:18 };
export const shelters = [{x:-8,z:18},{x:-21,z:-23},{x:27,z:-35},{x:-49,z:32}];
export function shelterPhase(seconds:number) { return Math.min(4,Math.max(0,Math.floor(seconds/60))); }
export function inShelter(x:number,z:number,seconds:number) {
  return shelters.some((s,i)=>i%2===shelterPhase(seconds)%2 && Math.hypot(x-s.x,z-s.z)<=standingRules.shelterRadius);
}
export function exposureRate(seconds:number) {
  if(seconds<standingRules.graceSeconds) return 0;
  return [1.2,2.2,3.5,5][Math.min(3,Math.floor((seconds-standingRules.graceSeconds)/standingRules.bandSeconds))];
}
export const worldLandmarks = [{ x:-29,z:-27 },{ x:35,z:-42 },{ x:-57,z:35 }];
export const worldHazards = [{ x:15,z:-14,r:5 },{ x:-19,z:13,r:5 },{ x:43,z:24,r:7 },{ x:-47,z:-5,r:6 }];
export function seededRandom(seed:number) {
  let n=seed>>>0;
  return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; };
}
export function energyLocations(seed:number) {
  const rng=seededRandom(seed);
  return Array.from({length:36},(_,index)=>({
    index,x:index===0 ? 3 : (rng()-.5)*155,z:index===0 ? 13 : (rng()-.5)*155
  }));
}
export type RivalInput = { x:number; z:number; run:boolean; extracting:boolean; gather?:boolean; jump?:boolean };
export type RivalPlayerView = {
  id:string; name:string; x:number; z:number; dimension:Dimension; health:number;
  stamina:number; temperature:number; gatherNotice?:string;
  y?:number;
  depletedPlants?:{index:number;readyAt:number}[];
  energy:number; extractedEnergy:number; collected:number[]; discoveries:number[];
  extractionProgress:number; extractionStatus:ExtractionStatus;
  outcome:'active'|'extracted'|'defeated'|'forfeit'|'timeout'|'winner'|'draw'; eventId:string; scheduledAt:number;
  decision:Decision; modifiers:Decision['modifiers']; globalEvent:Decision['globalEvent']; source:string;
};
export type RivalRoomView = {
  code:string; seed:number; mode:MatchMode; pressure:number; status:'waiting'|'running'|'ended'; startedAt:number;
  endsAt:number; serverNow:number; players:RivalPlayerView[];
};
export type RivalLink = { code:string; playerId:string; token:string; room:RivalRoomView };
