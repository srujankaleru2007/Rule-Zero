export const viewModes=['third','first','shoulder','wide','front','side','top','isometric'] as const;
export type ViewMode=typeof viewModes[number];
export const viewLabels:Record<ViewMode,string>={third:'Third person',first:'First person',shoulder:'Over the shoulder',
  wide:'Wide third person',front:'Front view',side:'Side view',top:'Top down',isometric:'Isometric'};
export function nextView(view:ViewMode):ViewMode {return viewModes[(viewModes.indexOf(view)+1)%viewModes.length];}
