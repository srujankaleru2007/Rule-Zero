export type GraphicsQuality='low'|'balanced'|'high';
export const graphicsSettings:Record<GraphicsQuality,{pixelRatio:number;shadow:number;bloom:boolean;bloomScale:number}> = {
  low:{pixelRatio:.8,shadow:512,bloom:false,bloomScale:.35},
  balanced:{pixelRatio:1,shadow:1024,bloom:true,bloomScale:.45},
  high:{pixelRatio:1.4,shadow:1536,bloom:true,bloomScale:.65}
};
