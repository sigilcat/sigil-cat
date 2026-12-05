// the makers' own montage. Deliberately separate from the rifle's representation/physics.
import { css } from '../core/util.js';

export const NOSCOPE_VIDEO = {
  file: 'assets/video/noscope.mp4', riser: 'assets/audio/noscope-riser.mp3',
  // back: seconds for the page to return after the video. 0 = at once (the makers, e1111-58: "it should just abruptly
  // return to normal").
  black: 5, in: 1, back: 0,
  // seconds play() gets to show a picture before "tap to play" is offered (a slow connection still starts by itself)
  patience: 4, readyPatience: 2,
  // The riser never gets louder than the video's opening (the makers, e1111-58). The video's first second peaks at
  // -19.6 LUFS momentary; the riser would reach -14.0. Its gain in dB every 0.1 s of the file, from
  // tools/audio/noscope-riser-cap.py (re-measured with this curve: -19.7 LUFS). The file is untouched.
  riserCap: { lufs: -19.6, step: 0.1, gainDb: [0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,-0.45,-1.35,-2.25,-2.95,-3.85,-4.55,-5.35,-5.95,-5.95,-5.95,-5.95,-5.95] },
};
css('noscope-video', `
.noscope-video.controls { position:fixed; inset:0; left:0; top:0; translate:none; width:100%; max-width:none;
  display:block; margin:0; background:#000; opacity:0; z-index:100; overflow:hidden; color:#eee; }
.noscope-video video { display:block; width:100%; height:100%; object-fit:contain; opacity:0; pointer-events:none; }
.noscope-video .video-controls { position:absolute; top:max(12px,env(safe-area-inset-top)); right:16px;
  display:flex; align-items:center; justify-content:center; gap:12px; }
.noscope-video.held .video-controls { visibility:hidden; }
.noscope-video .video-start { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; gap:14px;
  width:100%; margin:0; padding:0; border:0; background:none; color:#f3e6cf; cursor:pointer;
  font:800 13px/1 var(--type); font-stretch:125%; letter-spacing:.14em; text-transform:uppercase; }
.noscope-video .video-start[hidden] { display:none; }
.noscope-video .video-start svg { width:64px; height:64px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linejoin:round; }
body.noscope-showing #footer { z-index:101; opacity:1; visibility:hidden; }
body.noscope-showing #footer * { pointer-events:none; }
body.noscope-showing #footer .sound.controls { position:relative; left:auto; top:auto; translate:none;
  width:auto; max-width:none; margin:0; display:inline-flex; flex-wrap:nowrap; gap:10px;
  visibility:visible; color:#eee; --dark:#eee; --ink:#eee; letter-spacing:inherit; text-transform:inherit;
  background:#222; border-radius:5px; box-shadow:0 0 0 8px #222; }
body.noscope-showing #footer .sound button { font:inherit; padding:0; border-radius:0; background:none; color:#eee; }
body.noscope-showing #footer .sound button, body.noscope-showing #footer .sound input { pointer-events:auto; }
body.noscope-showing #volume { opacity:1; touch-action:none; }
body.noscope-showing #volume::-webkit-slider-runnable-track { background:linear-gradient(#eee,#eee) 0 / var(--v,80%) 100% no-repeat,#666; }
body.noscope-showing #volume::-moz-range-track { background:#666; }
`);

export function createNoScopeVideo(site) {
  const {audio,input}=site, C=NOSCOPE_VIDEO;
  // Only this small audio clip preloads. No URL is given to the video before fire().
  const ready=audio.load(C.riser);
  let run=null, bus=null, meter=null, lastEnd=null, media=null;
  // Phones that hold media back (2026-11-29, the makers: "on a couple of my users' phones, the 360 video was not playing").
  // The film starts a coast and five seconds of riser after the flick, so no press is under way when play() is called.
  // In-app browsers and strict autoplay settings then refuse it, unless that same element was loaded or played inside
  // an earlier press. So one element is kept for the page's life and every press before a run load()s it, empty: that
  // unlocks it and fetches nothing. A phone that still refuses (Low Power Mode) gets "tap to play".
  const video=document.createElement('video');video.playsInline=true;video.preload='auto';video.disablePictureInPicture=true;
  const unlock=()=>{if(!run&&!video.hasAttribute('src'))video.load();};
  for(const type of ['pointerup','touchend','click','keydown'])addEventListener(type,unlock,{capture:true,passive:true});
  function sound({muted,volume,levels}=audio.state()) {
    const v=volume*(levels?.sfx??1);   // the 360 is an effect: master x the settings screen's sound effects volume
    if(bus) bus.gain.value=muted?0:v;
    if(!run)return;
    run.video.muted=muted;run.video.volume=bus?1:v;
    const master=audio.output();
    if(master){master.gain.cancelScheduledValues(0);master.gain.value=0;}
  }
  audio.onChange(sound);
  // The cap as gain multipliers over [offset, offset + duration] of the file, linearly between the 0.1 s points.
  function capCurve(offset,duration){
    const {step,gainDb}=C.riserCap,n=Math.max(2,Math.round(duration/step)+1),last=gainDb.length-1;
    return Float32Array.from({length:n},(_,i)=>{
      const k=Math.min(last,(offset+i*duration/(n-1))/step),j=Math.min(last-1,Math.floor(k)),f=k-j;
      return 10**((gainDb[j]+(gainDb[j+1]-gainDb[j])*f)/20);
    });
  }
  function riser(r,offset,duration) {
    const source=audio.play(C.riser,{offset,duration,dest:bus});
    if(source){
      const c=audio.context(),curve=capCurve(offset,duration);   // play() starts it at this currentTime
      source.gain.gain.setValueCurveAtTime(curve,c.currentTime,duration);source.cap={offset,duration,at:c.currentTime,curve};
      r.sources.add(source);r.capped.push(source.cap);source.onended=()=>r.sources.delete(source);
    }
  }
  function finish(reason) {
    const r=run;if(!r||r.returning)return;
    r.returning=true;r.phase='back';lastEnd=reason;clearTimeout(r.late);
    cancelAnimationFrame(r.raf);r.video.pause();
    for(const source of r.sources){try{source.stop();}catch{/* already ended */}}r.sources.clear();
    const opacity=+getComputedStyle(r.root).opacity, videoOpacity=+getComputedStyle(r.video).opacity;
    for(const animation of r.root.getAnimations({subtree:true}))animation.cancel();
    r.video.style.opacity=videoOpacity;
    const restore=()=>{
      r.root.remove();r.video.removeAttribute('src');r.video.load();
      r.music?.();   // music lane (2026-11-15, e1115-13): the song picks up where it paused
      if(run!==r)return;
      run=null;document.body.classList.remove('noscope-showing');
      r.soundControl?.classList.remove('controls');input.lock('noscope-video',false);
      const master=audio.output(), state=audio.state();
      if(master){master.gain.cancelScheduledValues(0);master.gain.value=state.muted?0:state.volume;}
      r.returnedAt=performance.now();r.resolve();
    };
    // Abrupt by default: the overlay goes and the page's sound is back in the same task.
    if(!(C.back>0)){r.root.style.opacity=0;restore();return;}
    r.root.animate([{opacity},{opacity:0}],{duration:C.back*1000,fill:'forwards'}).finished.then(restore);
  }
  const stop=()=>finish('skip');
  // A player's skip (tap, click, Escape, the skip button) does nothing while the riser builds (playtest 4, the makers: "you
  // shouldnt be able to skip the 360 cutscene while in the riser"): r.held from the trigger through the black and the
  // riser's last second into the video; the skip button is hidden meanwhile. After it, skipping is as before.
  // api.stop() (checks, teardown) still ends it at any point.
  const skip=()=>{if(run?.held)return;stop();};input.onEscape.push(skip);
  function hold(r,on){r.held=on;r.root.classList.toggle('held',on);}
  function fire() {
    if(run)return run.promise;
    const root=document.createElement('div');
    // .controls is the input lock's explicit exemption. The overlay consumes its
    // own taps; underlying cat/page input remains locked. Controls share the page bus state.
    root.className='noscope-video controls';root.setAttribute('role','dialog');root.setAttribute('aria-label','360 no-scope video');
    const toolbar=document.createElement('div');toolbar.className='video-controls';
    const exit=document.createElement('button');exit.type='button';exit.textContent='skip';
    const tap=document.createElement('button');tap.type='button';tap.className='video-start';tap.hidden=true;
    tap.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z"/></svg><span>tap to play</span>';
    video.style.opacity='';toolbar.append(exit);root.append(video,tap,toolbar);document.body.appendChild(root);
    let resolve;const promise=new Promise(r=>{resolve=r;});
    const soundControl=document.querySelector('#footer .sound');
    soundControl?.classList.add('controls');document.body.classList.add('noscope-showing');
    const r=run={root,video,soundControl,resolve,promise,sources:new Set(),capped:[],phase:'loading',shown:false,returning:false,held:false};
    hold(r,true);
    input.lock('noscope-video',true);
    // music lane (2026-11-15, e1115-13: "After the 360, it should continue playing the music it was playing before, from
    // the same part it paused at"): the background music fades and pauses for the whole cutscene (src/core/music.js)
    // fade 0: the 360 cuts the whole page bus on this frame (sound() below), so a fade would play out unheard and the
    // song would come back that much further on; it pauses on the cut instead
    r.music=site.music?.hold('360',{fade:0});
    exit.onclick=skip;
    root.addEventListener('pointerup',e=>{if(!e.target.closest('.video-controls, .video-start'))skip();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();skip();}});
    const src=new URL('../../'+C.file,import.meta.url).href;
    // Nothing on screen yet and it is not coming by itself: ask for the press the phone wants (skip stays).
    const offer=why=>{if(run!==r||r.returning||r.shown||!r.asked)return;r.why=why;r.phase='tap';hold(r,false);tap.hidden=false;};
    const begin=()=>{
      r.asked=true;clearTimeout(r.late);r.late=setTimeout(()=>offer('slow'),C.patience*1000);
      // no waiting for data first: some phones fetch none until play() is called
      const p=video.play();p?.catch(e=>{if(e?.name!=='AbortError')offer('blocked');});
    };
    tap.onclick=()=>{
      if(run!==r||r.returning||r.shown)return;
      audio.context();tap.hidden=true;r.phase='waiting';
      if(video.error||r.failed){r.failed=false;video.src=src;video.load();}
      begin();
    };
    video.onended=()=>finish('ended');
    // broken before it was seen: the file may come on another try; broken part way: the page comes back
    video.onerror=()=>{if(run!==r||r.returning)return;if(r.shown)finish('error');else{r.failed=true;offer('error');}};
    video.onplaying=()=>{
      if(run!==r||r.returning||r.shown)return;
      r.shown=true;r.phase='playing';tap.hidden=true;clearTimeout(r.late);
      // If loading held us at black, resume the last second of the riser here.
      riser(r,C.black,C.in);
      hold(r,true);setTimeout(()=>{if(run===r)hold(r,false);},C.in*1000);
      video.animate([{opacity:0},{opacity:1}],{duration:C.in*1000,fill:'forwards',easing:'linear'});
    };
    const ctx=audio.context();
    if(ctx){
      if(!bus){bus=ctx.createGain();meter=ctx.createAnalyser();meter.fftSize=2048;bus.connect(meter);meter.connect(audio.destination());}
      if(!media){media=ctx.createMediaElementSource(video);media.connect(bus);}   // one per element, ever
    }
    sound();
    // Fetch starts now, with five seconds to buffer the faststart MP4.
    video.src=src;video.load();
    // (a riser that never arrives must not leave the page locked with nothing on it)
    Promise.race([ready,new Promise(res=>setTimeout(res,C.readyPatience*1000))]).then(()=>{
      if(run!==r||r.returning)return;
      const start=performance.now();r.phase='black';riser(r,0,C.black);
      root.animate([{opacity:0},{opacity:1}],{duration:C.black*1000,fill:'forwards',easing:'linear'});
      const frame=()=>{
        if(run!==r||r.returning)return;
        if(performance.now()-start>=C.black*1000){
          r.phase='waiting';
          if(video.readyState<3)hold(r,false);   // the riser's black part is over and the video is still loading: that can be skipped
          begin();if(r.failed)offer('error');
          return;
        }
        r.raf=requestAnimationFrame(frame);
      };r.raf=requestAnimationFrame(frame);
    });
    return promise;
  }
  const api={fire,stop,get active(){return !!run;},get phase(){return run?.phase??'idle';},get held(){return !!run?.held;},get lastEnd(){return lastEnd;},get why(){return run?.why??null;},
    get audio(){return {gain:bus?.gain.value??0,riser:!!run?.sources.size,pageGain:audio.output()?.gain.value??0,
      riserGain:[...(run?.sources||[])].map(s=>s.gain.gain.value),capped:run?[...run.capped]:[]};},
    capCurve,
    level(){if(!meter)return 0;const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);},
  };
  site.eggs.noscopeVideo=api;
  return api;
}
