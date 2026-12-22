// Original folk-inspired melody. A licensed recording can replace the synthesis
// by placing fairy-tail-main-theme.mp3 in src/audio-assets.
const recordings=import.meta.glob<string>('./audio-assets/fairy-tail-main-theme.{mp3,ogg,wav}',
  {eager:true,query:'?url',import:'default'});
const recording=Object.values(recordings)[0];

type Note=readonly [number,number]; // MIDI pitch and eighth-note duration
const melody:readonly Note[]=[
  [69,2],[72,1],[76,2],[74,1],[72,2],[69,1],[67,3],
  [65,2],[69,1],[72,2],[71,1],[67,3],[64,3],
  [69,2],[72,1],[77,2],[76,1],[74,2],[72,1],[69,3],
  [67,2],[71,1],[74,2],[72,1],[69,3],[67,3],
  [72,2],[76,1],[79,2],[76,1],[74,2],[72,1],[71,3],
  [69,2],[72,1],[76,2],[74,1],[72,2],[69,1],[65,3],
  [67,2],[71,1],[74,2],[77,1],[76,2],[74,1],[71,3],
  [69,3],[67,2],[64,1],[69,6]
];
const roots=[57,55,53,55,60,53,55,57];
const hz=(midi:number)=>440*Math.pow(2,(midi-69)/12);

export class LandingMusic {
  private ctx?:AudioContext;
  private bus?:GainNode;
  private reverb?:ConvolverNode;
  private wave?:PeriodicWave;
  private noise?:AudioBuffer;
  private media?:HTMLAudioElement;
  private timer?:number;
  private volume=.45;
  private next=0;
  private index=0;
  private beat=0;
  private playing=false;
  private generation=0;
  private pending?:Promise<boolean>;

  setVolume(value:number) {
    this.volume=Math.max(0,Math.min(1,value));
    if(this.media) this.media.volume=this.volume;
    if(this.ctx && this.bus) this.bus.gain.setTargetAtTime(this.volume*.55,this.ctx.currentTime,.08);
  }
  start():Promise<boolean> {
    if(this.playing) return Promise.resolve(true);
    if(this.pending) return this.pending;
    const pending=this.begin();this.pending=pending;
    void pending.finally(()=>{if(this.pending===pending) this.pending=undefined;});
    return pending;
  }
  private async begin():Promise<boolean> {
    if(this.playing) return true;
    const generation=this.generation;
    try {
      if(recording) {
        this.media ??= new Audio(recording);
        this.media.loop=true;this.media.volume=this.volume;
        await this.media.play();if(generation!==this.generation) {this.media.pause();return false;}
        this.playing=true;return true;
      }
      if(!this.ctx) this.initialize();
      const ctx=this.ctx!;
      await ctx.resume();
      if(generation!==this.generation || ctx.state!=='running') return false;
      this.playing=true;this.next=ctx.currentTime+.07;this.index=0;this.beat=0;
      this.schedule();this.timer=window.setInterval(()=>this.schedule(),80);
      return true;
    } catch {return false;}
  }
  private initialize() {
    const ctx=this.ctx=new AudioContext();
    const bus=this.bus=ctx.createGain();bus.gain.value=this.volume*.55;bus.connect(ctx.destination);
    // Bowed-string harmonics and a short room response.
    const real=new Float32Array(24),imag=new Float32Array(24);
    for(let i=1;i<24;i++) imag[i]=(i%2?.85:1)*Math.exp(-i/8)/Math.pow(i,.65);
    this.wave=ctx.createPeriodicWave(real,imag);
    let seed=41;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
    const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.4),ctx.sampleRate);
    for(let c=0;c<2;c++) {
      const data=impulse.getChannelData(c);
      for(let i=0;i<data.length;i++) data[i]=random()*Math.pow(1-i/data.length,3)*.32;
    }
    const reverb=this.reverb=ctx.createConvolver();reverb.buffer=impulse;
    const wet=ctx.createGain();wet.gain.value=.28;reverb.connect(wet);wet.connect(bus);
    const noise=this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const data=noise.getChannelData(0);for(let i=0;i<data.length;i++) data[i]=random();
  }
  private voice(pitch:number,t:number,duration:number,lead:boolean) {
    const ctx=this.ctx!,bus=this.bus!,amp=ctx.createGain(),filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.frequency.setValueAtTime(lead?2400:750,t);filter.Q.value=.7;
    filter.connect(amp);amp.connect(bus);amp.connect(this.reverb!);
    const osc=ctx.createOscillator();
    if(lead) osc.setPeriodicWave(this.wave!);else osc.type='triangle';
    osc.frequency.setValueAtTime(hz(pitch)*(lead?.995:1),t);
    osc.frequency.linearRampToValueAtTime(hz(pitch),t+.055);
    osc.connect(filter);
    const nodes:AudioNode[]=[osc,filter,amp];
    const peak=lead?.22:.065;
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(peak,t+Math.min(.085,duration*.3));
    amp.gain.setValueAtTime(peak*.8,t+duration*.72);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration+.09);
    if(lead) {
      const vibrato=ctx.createOscillator(),depth=ctx.createGain();vibrato.frequency.value=5.2;
      depth.gain.setValueAtTime(0,t);depth.gain.linearRampToValueAtTime(3.2,t+.18);
      vibrato.connect(depth);depth.connect(osc.frequency);vibrato.start(t);vibrato.stop(t+duration+.1);
      nodes.push(vibrato,depth);
      const bow=ctx.createBufferSource(),band=ctx.createBiquadFilter(),level=ctx.createGain();
      bow.buffer=this.noise!;bow.loop=true;band.type='bandpass';band.frequency.value=2100;band.Q.value=1;
      level.gain.value=.035;bow.connect(band);band.connect(level);level.connect(filter);
      bow.start(t);bow.stop(t+duration+.1);nodes.push(bow,band,level);
    }
    osc.onended=()=>nodes.forEach(n=>n.disconnect());osc.start(t);osc.stop(t+duration+.1);
  }
  private schedule() {
    const ctx=this.ctx;if(!ctx || !this.playing) return;
    const eighth=.265;
    while(this.next<ctx.currentTime+.25) {
      const [pitch,length]=melody[this.index];
      this.voice(pitch,this.next,length*eighth*.91,true);
      // Each bar has six eighth notes and a gentle bass pulse.
      for(let b=this.beat;b<this.beat+length;b++) {
        const pulse=b%6,offset=(b-this.beat)*eighth,root=roots[Math.floor(b/6)%roots.length];
        if(pulse===0 || pulse===3) this.voice(root+(pulse===3?7:0),this.next+offset,eighth*2.2,false);
        if(pulse===2 || pulse===5) this.voice(root+12,this.next+offset,eighth*.7,false);
      }
      this.next+=length*eighth;this.beat=(this.beat+length)%48;
      this.index=(this.index+1)%melody.length;
    }
  }
  stop() {
    this.generation++;this.playing=false;this.pending=undefined;
    if(this.timer!==undefined) window.clearInterval(this.timer);
    this.timer=undefined;
    if(this.media) {this.media.pause();this.media.currentTime=0;}
    if(this.ctx) {void this.ctx.close().catch(()=>{});this.ctx=undefined;}
    this.bus=undefined;this.reverb=undefined;
  }
}
