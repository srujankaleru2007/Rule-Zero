import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { characterById, type CharacterId } from './characters';
import type { Game, Snapshot } from './game';
import { emptyRecords, recordRun, extractionRules, type SoloRecords } from '../shared/solo';
import { inShelter, shelterPhase, type MatchMode, type RivalLink, type RivalRoomView } from '../shared/rivalry';
import { viewModes, viewLabels, type ViewMode } from '../shared/views';
import { enterRivalry, pollRivalry, leaveRivalry } from './rivalry';
import { worldAudio } from './audio';
import { LandingMusic } from './landingMusic';
import type { GraphicsQuality } from './graphicsQuality';
import './style.css';
import './landing.css';
const CharacterPicker=lazy(()=>import('./CharacterPicker'));

const initial: Snapshot = { dimension:'MUSPELHEIM', health:100, score:0, energy:0, elapsed:0, remaining:0,
  stamina:100,temperature:37,gatherNotice:'',view:'third',returning:false,
  source:'', warning:false, shifting:false, ended:false, discoveries:0, extractionDistance:0,
  extractionProgress:0, extractionStatus:'idle', result:null };
function loadRecords(): SoloRecords {
  try {
    const value=JSON.parse(localStorage.getItem('rule-zero-solo-records') || 'null');
    if (!value || typeof value.lastRunId!=='string') return { ...emptyRecords };
    const fields=['runs','extractions','bestExtractedEnergy','bestScore','longestSurvival'] as const;
    if (!fields.every(k=>Number.isFinite(value[k]) && value[k]>=0)) return { ...emptyRecords };
    return value as SoloRecords;
  } catch { return { ...emptyRecords }; }
}
function clock(s: number) { return Math.floor(s/60).toString().padStart(2,'0') + ':' + Math.floor(s%60).toString().padStart(2,'0'); }
function App() {
  const host=useRef<HTMLDivElement>(null);
  const game=useRef<Game | null>(null);
  const [music]=useState(()=>new LandingMusic());
  const [musicEnabled,setMusicEnabled]=useState(true);
  const [musicPlaying,setMusicPlaying]=useState(false);
  const musicActivated=useRef(false);
  const [running,setRunning]=useState(false);
  const [loading,setLoading]=useState(false);
  const [reduced,setReduced]=useState(false);
  const [quality,setQuality]=useState<GraphicsQuality>(()=>{try{
    const q=localStorage.getItem('rule-zero-quality');return q==='low'||q==='high'?q:'balanced';
  }catch{return 'balanced';}});
  function changeQuality(q:GraphicsQuality) {
    setQuality(q);try{localStorage.setItem('rule-zero-quality',q);}catch{}
  }
  const [hud,setHud]=useState(initial);
  const [error,setError]=useState('');
  const [round,setRound]=useState(0);
  const [records,setRecords]=useState(loadRecords);
  const [character,setCharacter]=useState<CharacterId>(()=>{
    try { return characterById(localStorage.getItem('rule-zero-character')).id; } catch { return 'explorer'; }
  });
  function selectCharacter(id:CharacterId) {
    setCharacter(id);
    try { localStorage.setItem('rule-zero-character',id); } catch {}
  }
  const [lobby,setLobby]=useState(false);
  const [mode,setMode]=useState<MatchMode>('rivalry');
  const [name,setName]=useState('Explorer');
  const [code,setCode]=useState('');
  const [link,setLink]=useState<RivalLink | null>(null);
  const [room,setRoom]=useState<RivalRoomView | null>(null);
  const [connectionError,setConnectionError]=useState('');
  const [panel,setPanel]=useState<'manual'|'patch'|null>(null);
  const [online,setOnline]=useState<boolean|null>(null);
  const [volume,setVolume]=useState(()=>{
    try {const v=localStorage.getItem('rule-zero-volume');return v===null ? .45 : Math.max(0,Math.min(1,Number(v)||0));}
    catch{return .45;}
  });
  useEffect(()=>{
    worldAudio.setVolume(volume);
    music.setVolume(volume);
    try {localStorage.setItem('rule-zero-volume',String(volume));} catch {}
  },[volume,music]);
  useEffect(()=>{
    if(running || !musicEnabled) {music.stop();setMusicPlaying(false);return;}
    const play=()=>{musicActivated.current=true;void music.start().then(setMusicPlaying);};
    if(musicActivated.current) play();
    const activate=(e:Event)=>{
      if(e.target instanceof Element && e.target.closest('[data-music-toggle]')) return;
      window.removeEventListener('pointerdown',activate,true);
      window.removeEventListener('keydown',activate,true);
      play();
    };
    if(!musicActivated.current) {
      window.addEventListener('pointerdown',activate,true);
      window.addEventListener('keydown',activate,true);
    }
    return ()=>{window.removeEventListener('pointerdown',activate,true);window.removeEventListener('keydown',activate,true);};
  },[running,musicEnabled,music]);
  useEffect(()=>()=>music.stop(),[music]);
  function toggleMusic() {
    if(musicPlaying) {setMusicEnabled(false);music.stop();setMusicPlaying(false);}
    else {musicActivated.current=true;setMusicEnabled(true);void music.start().then(setMusicPlaying);}
  }
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/health',{signal:controller.signal}).then(r=>setOnline(r.ok)).catch(()=>{if(!controller.signal.aborted)setOnline(false);});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!panel) return;
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape') setPanel(null);};
    window.addEventListener('keydown',close);return ()=>window.removeEventListener('keydown',close);
  },[panel]);
  function enableAudio() {worldAudio.unlock();worldAudio.cue('ui','MUSPELHEIM');}
  useEffect(()=>()=>{ game.current?.dispose(); },[]);
  useEffect(()=>{
    if(!link) return;
    let cancelled=false, pending=false, started=false;
    const poll=async()=>{
      if(pending || cancelled) return;
      pending=true;
      try {
        await pollRivalry(link,started ? game.current?.getInput() : undefined);
        if(cancelled) return;
        setRoom(link.room); setConnectionError('');
        if(link.room.status==='running' && !started && host.current) {
          started=true;
          const [{Game},{initPhysics}]=await Promise.all([import('./game'),import('./physics')]);
          await initPhysics();
          if(cancelled || !host.current) return;
          game.current?.dispose(); setHud(initial);
          game.current=new Game(host.current,null,setHud,reduced,link,character,quality);
          setRunning(true); setLobby(false); setRound(r=>r+1);
        }
        if(link.room.status==='ended' && !started) setConnectionError('Match ended before the scene loaded.');
      } catch (e) {
        if(!cancelled) setConnectionError(e instanceof Error ? e.message : 'Connection interrupted');
      } finally { pending=false; }
    };
    void poll();
    const timer=window.setInterval(poll,150);
    return ()=>{cancelled=true;window.clearInterval(timer);};
  },[link,reduced,character,quality]);
  useEffect(()=>{
    if (hud.result && !link) {
      const next=recordRun(loadRecords(),hud.result);
      setRecords(next);
      try { localStorage.setItem('rule-zero-solo-records',JSON.stringify(next)); } catch {}
      if (document.pointerLockElement) document.exitPointerLock();
    }
  },[hud.result,link]);
  async function enter(join:boolean) {
    enableAudio();
    setLoading(true); setError('');
    try {
      const next=await enterRivalry(name,join ? code.trim() : '',mode);
      setRoom(next.room); setLink(next); setConnectionError('');
    } catch(e) { setError(e instanceof Error ? e.message : 'Could not enter room'); }
    finally { setLoading(false); }
  }
  function returnToMenu() {
    if(link) void leaveRivalry(link);
    game.current?.dispose(); game.current=null;
    setLink(null); setRoom(null); setRunning(false); setLobby(false);
    setHud(initial); setError(''); setConnectionError('');
  }
  async function start() {
    if (loading || !host.current) return;
    enableAudio();
    setLoading(true); setError('');
    try {
      const [{ Game, openSession }, { initPhysics }]=await Promise.all([import('./game'),import('./physics')]);
      await initPhysics();
      let session: Awaited<ReturnType<typeof openSession>> | null=null;
      try { session=await openSession(); } catch { setError('Director offline. Running with local scheduling.'); }
      game.current?.dispose(); setHud(initial);
      game.current=new Game(host.current,session,setHud,reduced,undefined,character,quality);
      setRunning(true); setRound(r=>r+1);
    } catch { setError('WebGL could not start. Please enable hardware acceleration and try again.'); setRunning(false); }
    setLoading(false);
  }
  const fire=hud.dimension==='MUSPELHEIM';
  const standing=room?.mode==='last-standing';
  const own=room?.players.find(p=>p.id===link?.playerId);
  const matchSeconds=room?.startedAt ? Math.max(0,(room.serverNow-room.startedAt)/1000) : 0;
  const sheltered=own ? inShelter(own.x,own.z,matchSeconds) : false;
  return <main className={running ? (fire ? 'playing fire' : 'playing ice') : 'landing'}>
    <div className="viewport" ref={host}/>
    {!running && <section className="intro">
      <header className="landing-header">
        <div className="brand"><span className="mark">R<span>0</span></span><span>RULE ZERO <small>FIELD SYSTEMS</small></span></div>
        <nav className="landing-nav" aria-label="Field resources">
          <button onClick={()=>setPanel('manual')}>Field manual</button><i/>
          <button onClick={()=>setPanel('patch')}>Patch notes</button><i/>
          <span>Server status / <b className={online ? 'online' : ''}>{online===null ? 'Checking' : online ? 'Online' : 'Offline'}</b></span>
        </nav>
      </header>
      <div className="landing-content">
        <aside className="landing-character"><Suspense fallback={<div className="character-loading">Loading character preview…</div>}>
          <CharacterPicker value={character} onChange={selectCharacter}/>
        </Suspense></aside>
      <section className="introbody">
        <div className="eyebrow"><i/> DIMENSIONAL SURVIVAL SIMULATION</div>
        <h1>RULE <em>ZERO</em></h1>
        <p className="tagline">The world remembers nothing.</p>
        <p className="description">Explore a shifting landscape, gather Reality Fragments and find a way back to the real world.</p>
        {!lobby && <div className="mode-actions">
          <button className="launch" onClick={start} disabled={loading}>{loading ? 'Establishing link…' : 'Enter solo world'} <span>↗</span></button>
          <button className="secondary" onClick={()=>{setMode('rivalry');setLobby(true);setError('');}}>Dimensional Rivalry</button>
          <button className="secondary" onClick={()=>{setMode('last-standing');setLobby(true);setError('');}}>Last Reality Standing</button>
        </div>}
        {lobby && <div className="lobby">
          <h2>{mode==='last-standing' ? 'Last Reality Standing' : 'Dimensional Rivalry'}</h2>
          {mode==='last-standing' && !link && <p>Survive escalating exposure. Follow active shelter rings and collect fragments to restore health.</p>}
          {!link ? <>
            <label>Explorer name<input value={name} maxLength={20} onChange={e=>setName(e.target.value)}/></label>
            <button className="launch" disabled={loading} onClick={()=>void enter(false)}>Create room</button>
            <label>Room code<input value={code} maxLength={6} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>
            <button className="secondary" disabled={loading || code.length!==6} onClick={()=>void enter(true)}>Join room</button>
          </> : <>
            <p>Room code <strong>{link.code}</strong></p>
            <p>{room?.mode==='last-standing' ? 'Last Reality Standing' : 'Dimensional Rivalry'} · {room?.players.length ?? 1} / 2 explorers</p>
            {connectionError && <p className="notice">{connectionError}</p>}
          </>}
          <button className="secondary" onClick={()=>{returnToMenu();setMode('rivalry');}}>Back to menu</button>
        </div>}
        {error && <p className="notice">{error}</p>}
        <label className="setting"><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> Reduce transition motion</label>
        <label className="setting">Graphics quality
          <select value={quality} onChange={e=>changeQuality(e.target.value as GraphicsQuality)}>
            <option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option>
          </select>
        </label>
        <div className="landing-audio"><button type="button" data-music-toggle onClick={toggleMusic} aria-pressed={musicPlaying}>{musicPlaying ? 'Pause music' : 'Play music'}</button>
          <button type="button" onClick={()=>{worldAudio.unlock();setVolume(volume ? 0 : .45);}}>{volume ? 'Sound on' : 'Sound off'}</button>
          <input aria-label="Audio volume" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></div>
      </section>
      </div>
      <div className="introfoot"><span>SOLO SURVIVAL</span><span>BEST EXTRACTION / {records.bestExtractedEnergy} ENERGY</span><span>BUILD 0.1</span></div>
      {panel && <div className="manual-backdrop" onClick={()=>setPanel(null)}>
        <section className="manual-panel" role="dialog" aria-modal="true" aria-label={panel==='manual' ? 'Field manual' : 'Patch notes'} onClick={e=>e.stopPropagation()}>
          <button className="manual-close" onClick={()=>setPanel(null)} aria-label="Close">×</button>
          <div className="eyebrow">{panel==='manual' ? 'FIELD MANUAL' : 'PATCH NOTES'}</div>
          <h2>{panel==='manual' ? 'Explorer controls' : 'World systems update'}</h2>
          {panel==='manual' ? <><p>WASD to move, Space to jump, Shift to run, and R to gather nearby plants.</p>
            <p>Click to look around. Escape releases the pointer. Press V to cycle camera views. Hold E at the beacon to activate it.</p></>
            : <><p>Realm terrain now uses distinct seeded landforms and channels. Muspelheim lava and Niflheim ice have separate physical behaviour.</p>
              <p>World preparation runs in batches. Realm ambience, music and spatial cues crossfade on shifts.</p></>}
          <button className="secondary" onClick={()=>setPanel(null)}>Close</button>
        </section>
      </div>}
    </section>}
    {running && <div className="hud" key={round}>
      <header className="topbar"><div className="hudbrand"><span className="mark">R<span>0</span></span><b>RULE ZERO</b></div>
        <div className="realm"><i/> <span>{hud.dimension}</span></div>
        <div className="clock"><small>RUN TIME</small>{clock(hud.elapsed)}</div></header>
      <div className="crosshair">+</div>
      {!hud.ended && <label className="viewpicker">VIEW / V
        <select value={hud.view} onChange={e=>game.current?.setView(e.target.value as ViewMode)}>
          {viewModes.map(v=><option key={v} value={v}>{viewLabels[v]}</option>)}
        </select></label>}
      {!hud.ended && <label className="soundhud">AUDIO
        <input aria-label="Audio volume" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/>
      </label>}
      {!hud.ended && standing && room && <div className="extractionhud">
        <small>ENVIRONMENTAL EXPOSURE</small>
        <strong>{sheltered ? 'Sheltered' : 'Exposed'}</strong>
        <span>{sheltered ? 'Active shelter' : `Pressure ${room.pressure.toFixed(1)} HP/s`}</span>
        {shelterPhase(matchSeconds)<4 && <span>Shelters shift in {Math.ceil((shelterPhase(matchSeconds)+1)*60-matchSeconds)}s</span>}
      </div>}
      {!hud.ended && !standing && <div className="extractionhud">
        <small>EXTRACTION BEACON</small>
        <strong>{Math.ceil(hud.extractionDistance)} m</strong>
        {hud.extractionStatus==='interrupted' ? <span>Activation interrupted</span> : hud.extractionDistance<=extractionRules.radius
          ? <span>{hud.energy<1 ? 'Collect energy before extracting' : 'Hold E to extract'}</span>
          : <span>Follow the teal beacon</span>}
        {hud.extractionStatus==='charging' && <div className="extractbar"><b style={{width:100*hud.extractionProgress/extractionRules.holdSeconds+'%'}}/></div>}
      </div>}
      {hud.shifting && <div className="shiftflash">REALITY SHIFT</div>}
      {hud.returning && <div className="returnnotice">You have returned to the real world.</div>}
      <div className="bottomhud">
          <div className="vitals"><small>VITALS</small><div className="health"><b style={{width:Math.max(0,hud.health)+'%'}}/></div><span>{Math.ceil(hud.health)} HP · {hud.temperature.toFixed(1)}°C</span>
            <div className="health stamina"><b style={{width:hud.stamina+'%'}}/></div><span>{Math.ceil(hud.stamina)} stamina</span></div>
        <div className="stats"><div><small>ENERGY</small><b>{hud.energy.toString().padStart(2,'0')}</b></div><div><small>SCORE</small><b>{hud.score}</b></div></div>
      </div>
        {hud.gatherNotice && !hud.ended && <div className="herbnotice">{hud.gatherNotice}</div>}
        <div className="controls"><span>W A S D / MOVE</span><span>SPACE / JUMP</span><span>SHIFT / RUN</span><span>E / EXTRACT</span><span>R / GATHER</span><span>V / VIEW</span><span>CLICK / LOOK · ESC RELEASE</span></div>
      <div className="source">DIRECTOR / {hud.source.toUpperCase()}</div>
      {link && room && !hud.ended && <div className="rivalboard">
        <small>{standing ? 'LAST REALITY STANDING' : 'RIVALRY'} · {clock(Math.max(0,(room.endsAt-room.serverNow)/1000))} LEFT</small>
        {room.players.map(p=><span key={p.id}>{p.name}{p.id===link.playerId ? ' (you)' : ''} · {standing ? p.outcome==='active' ? 'Alive' : p.outcome : p.extractedEnergy+' banked'}</span>)}
      </div>}
      {link && connectionError && <div className="warning">{connectionError}</div>}
      {hud.result && <div className="endpanel">
        <div className="eyebrow">{standing ? 'LAST REALITY STANDING' : link ? 'DIMENSIONAL RIVALRY' : 'SOLO SURVIVAL'} / RESULTS</div>
        <h2>{standing ? own?.outcome==='winner' ? 'Last reality standing' : own?.outcome==='draw' ? 'Match drawn' : 'Eliminated' : hud.result.outcome==='extracted' ? 'Extraction successful' : 'Expedition lost'}</h2>
        <p>{standing ? 'Survival '+clock(hud.result.survivalSeconds) : hud.result.outcome==='extracted' ? 'Energy secured.' : 'Unbanked energy lost.'}</p>
        {!standing && <p>Extracted energy {hud.result.extractedEnergy} · Discoveries {hud.result.discoveries}<br/>
          Score {hud.result.score} · Survival {clock(hud.result.survivalSeconds)}</p>}
        {link && room && <div className="resultsboard">
          <strong>{room.status==='ended' ? 'Final standings' : 'Live standings'}</strong>
          {standing && room.status==='ended' && <p>{room.players.find(p=>p.outcome==='winner')?.name ?? 'No survivor'} {room.players.some(p=>p.outcome==='winner') ? 'wins' : '· Draw'}</p>}
          {!standing && room.status==='ended' && <p>{Math.max(...room.players.map(p=>p.extractedEnergy))===0
            ? 'No successful extraction'
            : room.players.filter(p=>p.extractedEnergy===Math.max(...room.players.map(q=>q.extractedEnergy))).length>1
              ? 'Shared victory' : room.players.reduce((a,b)=>a.extractedEnergy>b.extractedEnergy ? a : b).name+' wins'}</p>}
          {[...room.players].sort((a,b)=>b.extractedEnergy-a.extractedEnergy).map(p=>
            <p key={p.id}>{p.name} · {standing ? p.outcome : p.extractedEnergy+' banked · '+p.outcome}</p>)}
        </div>}
        <button className="launch" onClick={link ? returnToMenu : start} disabled={loading}>{link ? 'Return to menu' : loading ? 'Starting…' : 'Restart run'} <span>↗</span></button>
      </div>}
    </div>}
  </main>;
}

export default App;

