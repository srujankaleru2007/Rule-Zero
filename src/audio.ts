import type { Dimension } from '../shared/contracts';
import { riverX } from '../shared/terrain';
import { weatherAt } from '../shared/environment';

type Profile={wind:number;rumble:number;notes:number[];pulse:number;voice:OscillatorType};
const profiles:Record<Dimension,Profile>={
  MUSPELHEIM:{wind:680,rumble:52,notes:[55,65.41,82.41,73.42],pulse:3.5,voice:'triangle'},
  NIFLHEIM:{wind:1550,rumble:95,notes:[73.42,110,130.81,98],pulse:5,voice:'sine'},
  ASGARD:{wind:1200,rumble:110,notes:[110,164.81,220,146.83],pulse:4,voice:'sine'},
  JOTUNHEIM:{wind:850,rumble:38,notes:[41.2,55,61.74,49],pulse:5.5,voice:'triangle'},
  VANAHEIM:{wind:1900,rumble:145,notes:[130.81,164.81,196,146.83],pulse:4.5,voice:'sine'},
  ALFHEIM:{wind:2200,rumble:165,notes:[146.83,220,293.66,196],pulse:3,voice:'sine'},
  NIDAVELLIR:{wind:470,rumble:68,notes:[61.74,92.5,123.47,82.41],pulse:2.5,voice:'triangle'},
  HELHEIM:{wind:720,rumble:44,notes:[46.25,69.3,92.5,51.91],pulse:6,voice:'sine'},
  MIDGARD:{wind:1600,rumble:125,notes:[130.81,196,261.63,174.61],pulse:5,voice:'sine'},
  VOID:{wind:950,rumble:60,notes:[55,82.41,116.54,73.42],pulse:4,voice:'sine'}
};
type Layer={realm:Dimension;bus:GainNode;nodes:AudioNode[];sources:AudioScheduledSourceNode[];
  music:OscillatorNode[];river:PannerNode;wind:GainNode;phrase:number;event:number};

export class WorldAudio {
  private ctx?:AudioContext;
  private master?:GainNode;
  private noise?:AudioBuffer;
  private layer?:Layer;
  private fading?:Layer;
  private volume=.45;
  private lastStep=-1;
  private lastCall=-1;
  unlock() {
    try {
      if(!this.ctx) {
        this.ctx=new AudioContext();
        this.master=this.ctx.createGain(); this.master.gain.value=this.volume;
        this.master.connect(this.ctx.destination);
        const size=this.ctx.sampleRate*3, buffer=this.ctx.createBuffer(1,size,this.ctx.sampleRate);
        const data=buffer.getChannelData(0); let n=931;
        for(let i=0;i<size;i++) {n=(Math.imul(n,1664525)+1013904223)>>>0;data[i]=n/2147483648-1;}
        this.noise=buffer;
      }
      if(this.ctx.state==='suspended') void this.ctx.resume().catch(()=>{});
    } catch { /* Audio is optional on browsers without Web Audio. */ }
  }
  setVolume(v:number) {
    this.volume=Math.max(0,Math.min(1,v));
    if(this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.08);
  }
  private destroy(layer:Layer) {
    for(const s of layer.sources) {try{s.stop();}catch{}}
    for(const n of layer.nodes) n.disconnect();
    layer.bus.disconnect();
  }
  setRealm(realm:Dimension) {
    const ctx=this.ctx;
    if(!ctx || !this.master || !this.noise || this.layer?.realm===realm) return;
    const now=ctx.currentTime, bus=ctx.createGain(); bus.gain.value=0; bus.connect(this.master);
    const nodes:AudioNode[]=[], sources:AudioScheduledSourceNode[]=[], music:OscillatorNode[]=[];
    const profile=profiles[realm];
    const noiseLayer=(frequency:number,level:number,spatial=false)=>{
      const src=ctx.createBufferSource();src.buffer=this.noise!;src.loop=true;
      const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=frequency;
      const gain=ctx.createGain();gain.gain.value=level;
      src.connect(filter);filter.connect(gain);
      const pan=ctx.createPanner();pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=3;pan.maxDistance=45;pan.rolloffFactor=1.3;
      if(spatial) {gain.connect(pan);pan.connect(bus);} else gain.connect(bus);
      nodes.push(src,filter,gain,pan);sources.push(src);src.start(now,spatial?1:0);
      return {pan,gain};
    };
    const wind=noiseLayer(profile.wind,.13).gain;
    noiseLayer(profile.rumble,.23);
    const river=noiseLayer(realm==='MUSPELHEIM'?220:realm==='NIFLHEIM'?350:1300,.35,true).pan;
    for(let i=0;i<3;i++) {
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type=profile.voice;osc.frequency.value=profile.notes[0]*[1,1.5,2][i];
      gain.gain.value=[.022,.012,.006][i]; osc.connect(gain);gain.connect(bus);osc.start(now);
      nodes.push(osc,gain);sources.push(osc);music.push(osc);
    }
    this.layer={realm,bus,nodes,sources,music,river,wind,phrase:-1,event:-1};
    bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(1,now+1.8);
  }
  transition(realm:Dimension) {
    if(this.layer?.realm===realm) return;
    const old=this.layer, ctx=this.ctx;
    if(this.fading) {this.destroy(this.fading);this.fading=undefined;}
    if(old && ctx) {
      old.bus.gain.cancelScheduledValues(ctx.currentTime);
      old.bus.gain.setTargetAtTime(0,ctx.currentTime,.55);
    }
    this.setRealm(realm);
    if(old && ctx) {
      this.fading=old;
      window.setTimeout(()=>{if(this.fading===old){this.destroy(old);this.fading=undefined;}},3500);
    }
    this.cue('shift',realm);
  }
  cue(kind:'step'|'shift'|'ui'|'discovery'|'creature',realm:Dimension,x?:number,y?:number,z?:number) {
    const ctx=this.ctx;
    if(!ctx || !this.master || !this.noise) return;
    const t=ctx.currentTime, gain=ctx.createGain(), nodes:AudioNode[]=[gain];
    const duration=kind==='shift'?1.6:kind==='creature'?.7:kind==='discovery'?.8:.14;
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(kind==='shift'?.13:kind==='step'?.055:.035,t+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    if(x!==undefined && y!==undefined && z!==undefined) {
      const pan=ctx.createPanner();pan.panningModel='HRTF';pan.refDistance=2;pan.maxDistance=35;
      pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z;gain.connect(pan);pan.connect(this.master);nodes.push(pan);
    } else gain.connect(this.master);
    let source:AudioScheduledSourceNode;
    if(kind==='step') {
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      src.buffer=this.noise;filter.type='lowpass';filter.frequency.value=realm==='NIFLHEIM'?850:realm==='MUSPELHEIM'?320:550;
      src.connect(filter);filter.connect(gain);nodes.push(src,filter);source=src;
    } else {
      const osc=ctx.createOscillator();osc.type=kind==='shift'?'sine':'triangle';
      const hz=kind==='shift'?profiles[realm].notes[0]*2:kind==='ui'?440:kind==='creature'?180:660;
      osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*(kind==='shift'?.45:1.25),t+duration);
      osc.connect(gain);nodes.push(osc);source=osc;
    }
    source.onended=()=>{for(const n of nodes)n.disconnect();};source.start(t);source.stop(t+duration+.02);
  }
  private environmentalCue(realm:Dimension,x:number,y:number,z:number) {
    const ctx=this.ctx;
    if(!ctx || !this.master || !this.noise) return;
    const t=ctx.currentTime, pan=ctx.createPanner(), gain=ctx.createGain();
    pan.panningModel='HRTF';pan.refDistance=3;pan.maxDistance=40;
    pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z;
    gain.connect(pan);pan.connect(this.master);
    const tonal=['VANAHEIM','MIDGARD','ASGARD','ALFHEIM'].includes(realm);
    const nodes:AudioNode[]=[gain,pan];
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.045,t+.04);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.65);
    let source:AudioScheduledSourceNode;
    if(tonal) {
      const osc=ctx.createOscillator();osc.type='sine';
      const bird=realm==='VANAHEIM'||realm==='MIDGARD';
      const hz=bird ? 1250 : realm==='ASGARD' ? 440 : 780;
      osc.frequency.setValueAtTime(hz,t);
      osc.frequency.exponentialRampToValueAtTime(hz*(bird?1.6:1.5),t+.14);
      osc.frequency.exponentialRampToValueAtTime(hz*(bird?.85:1),t+.55);
      osc.connect(gain);nodes.push(osc);source=osc;
    } else {
      const noise=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      noise.buffer=this.noise;filter.type='bandpass';
      filter.frequency.value=realm==='NIFLHEIM'?1700:realm==='NIDAVELLIR'?750:180;
      filter.Q.value=realm==='NIDAVELLIR'?8:2;
      noise.connect(filter);filter.connect(gain);nodes.push(noise,filter);source=noise;
    }
    source.onended=()=>{for(const node of nodes) node.disconnect();};
    source.start(t);source.stop(t+.7);
  }
  update(realm:Dimension,time:number,x:number,y:number,z:number,yaw:number,moving:boolean,seed:number,creature?:{x:number;z:number}) {
    const ctx=this.ctx, layer=this.layer;
    if(!ctx || !layer || layer.realm!==realm) return;
    const t=ctx.currentTime, listener=ctx.listener;
    listener.positionX.value=x;listener.positionY.value=y+1.4;listener.positionZ.value=z;
    listener.forwardX.value=-Math.sin(yaw);listener.forwardY.value=0;listener.forwardZ.value=-Math.cos(yaw);
    listener.upX.value=0;listener.upY.value=1;listener.upZ.value=0;
    layer.river.positionX.value=riverX(z,realm,seed);layer.river.positionY.value=-1.8;layer.river.positionZ.value=z;
    const profile=profiles[realm], phrase=Math.floor(time/profile.pulse);
    const event=Math.floor(time/5);
    if(event!==layer.event) {
      layer.event=event;
      layer.wind.gain.setTargetAtTime(.09+weatherAt(realm,time,seed).wind*.13,t,.8);
      if(event>0) {
        const angle=(event*2.39996+seed%13);
        this.environmentalCue(realm,x+Math.cos(angle)*12,y+2,z+Math.sin(angle)*12);
      }
    }
    if(phrase!==layer.phrase) {
      layer.phrase=phrase;
      for(let i=0;i<layer.music.length;i++)
        layer.music[i].frequency.setTargetAtTime(profile.notes[(phrase+i*2)%profile.notes.length]*[1,1.5,2][i],t,.6);
    }
    if(moving && time-this.lastStep>.48) {this.lastStep=time;this.cue('step',realm,x,y,z);}
    if(creature && time-this.lastCall>8) {
      this.lastCall=time;this.cue('creature',realm,creature.x,y,creature.z);
    }
  }
  stop() {
    if(this.layer) {this.destroy(this.layer);this.layer=undefined;}
    if(this.fading) {this.destroy(this.fading);this.fading=undefined;}
    this.lastStep=-1;this.lastCall=-1;
  }
}
export const worldAudio=new WorldAudio();
