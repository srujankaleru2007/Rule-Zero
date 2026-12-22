import test from 'node:test';
import assert from 'node:assert/strict';
import { WorldAudio } from '../src/audio';

class Param {
  value=0; targets:number[]=[];
  setValueAtTime(v:number){this.value=v;}
  setTargetAtTime(v:number){this.value=v;this.targets.push(v);}
  linearRampToValueAtTime(v:number){this.value=v;}
  exponentialRampToValueAtTime(v:number){this.value=v;}
  cancelScheduledValues(){}
}
class AudioNodeStub {
  gain=new Param();frequency=new Param();Q=new Param();
  positionX=new Param();positionY=new Param();positionZ=new Param();
  forwardX=new Param();forwardY=new Param();forwardZ=new Param();
  upX=new Param();upY=new Param();upZ=new Param();
  stopped=false;disconnected=false;
  connect(){return this;} disconnect(){this.disconnected=true;}
  start(){} stop(){this.stopped=true;}
}
class AudioContextStub {
  static instances:AudioContextStub[]=[];
  currentTime=0;sampleRate=8;state='running';destination=new AudioNodeStub();
  listener=new AudioNodeStub();sources:AudioNodeStub[]=[];
  constructor(){AudioContextStub.instances.push(this);}
  createGain(){return new AudioNodeStub();}
  createPanner(){return new AudioNodeStub();}
  createBiquadFilter(){return new AudioNodeStub();}
  createOscillator(){const n=new AudioNodeStub();this.sources.push(n);return n;}
  createBufferSource(){const n=new AudioNodeStub();this.sources.push(n);return n;}
  createBuffer(){return {getChannelData:()=>new Float32Array(24)};}
}
test('realm audio crossfades without duplicating or retaining old sources',()=>{
  const oldContext=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
  const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  const timers:(()=>void)[]=[];
  Object.defineProperty(globalThis,'AudioContext',{value:AudioContextStub,configurable:true});
  Object.defineProperty(globalThis,'window',{value:{setTimeout:(fn:()=>void)=>timers.push(fn)},configurable:true});
  try {
    const audio=new WorldAudio();
    audio.setRealm('MUSPELHEIM');
    assert.equal(AudioContextStub.instances.length,0,'audio waits for interaction');
    audio.unlock();audio.setRealm('MUSPELHEIM');
    const ctx=AudioContextStub.instances.at(-1)!;
    const first=[...ctx.sources];
    audio.setRealm('MUSPELHEIM');
    assert.equal(ctx.sources.length,first.length);
    audio.transition('NIFLHEIM');
    assert.ok(first.some(s=>!s.stopped),'old ambience survives the crossfade');
    timers.splice(0).forEach(fn=>fn());
    assert.ok(first.every(s=>s.stopped && s.disconnected));
    audio.update('NIFLHEIM',6,0,0,0,0,false,42);
    audio.stop();
    assert.ok(ctx.sources.slice(0,first.length+7).every(s=>s.stopped));
  } finally {
    if(oldContext) Object.defineProperty(globalThis,'AudioContext',oldContext);
    else Reflect.deleteProperty(globalThis,'AudioContext');
    if(oldWindow) Object.defineProperty(globalThis,'window',oldWindow);
    else Reflect.deleteProperty(globalThis,'window');
  }
});
