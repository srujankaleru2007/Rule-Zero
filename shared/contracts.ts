export const dimensions = ['MUSPELHEIM','NIFLHEIM','ALFHEIM','NIDAVELLIR','VOID','JOTUNHEIM','VANAHEIM','ASGARD','HELHEIM','MIDGARD'] as const;
export type Dimension = typeof dimensions[number];
// Legacy worlds remain readable, but the Director cannot select Void.
// Midgard is an ending destination and never belongs to the shift pool.
export const shiftDimensions:Dimension[] = dimensions.filter(d=>d!=='VOID' && d!=='MIDGARD');
// Four tickets make Muspelheim more common while retaining every active realm.
export function realmTickets(exclude?:Dimension):Dimension[] {
  return shiftDimensions.filter(d=>d!==exclude).flatMap(d=>d==='MUSPELHEIM' ? [d,d,d,d] : [d]);
}
export type Decision = {
  nextDimension: Dimension;
  shiftDelaySeconds: number;
  globalEvent: 'NONE' | 'ASH_FALL' | 'BLIZZARD';
  modifiers: { gravity: number; friction: number; hazardIntensity: number };
  transitionCue: 'ASH_WIND' | 'FROST_WIND' | 'LIGHT_MOTES' | 'STONE_DUST' | 'VOID_RIFT' | 'MIST_WIND';
};
export type Context = { playerId: string; currentDimension: Dimension; survivalSeconds: number; energy: number; seed: number; shifts: number; mode?: 'solo'|'rivalry'|'last-standing' };
export const bounds = { minDelay: 25, maxDelay: 55, minGravity: 0.8, maxGravity: 1.2, minFriction: 0.1, maxFriction: 1, minHazard: 0.5, maxHazard: 1 };
export const dimensionCues:Record<Dimension,Decision['transitionCue']>={
  MUSPELHEIM:'ASH_WIND',NIFLHEIM:'FROST_WIND',ALFHEIM:'LIGHT_MOTES',
  NIDAVELLIR:'STONE_DUST',VOID:'VOID_RIFT',JOTUNHEIM:'MIST_WIND',VANAHEIM:'MIST_WIND',
  ASGARD:'MIST_WIND',HELHEIM:'MIST_WIND',MIDGARD:'MIST_WIND'
};
export function isDimension(value:unknown):value is Dimension {
  return typeof value==='string' && (dimensions as readonly string[]).includes(value);
}
export function otherDimension(d: Dimension, entropy=0): Dimension {
  const choices=realmTickets(d);
  return choices[((Math.floor(entropy)%choices.length)+choices.length)%choices.length];
}
