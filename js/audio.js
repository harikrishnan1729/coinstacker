'use strict';
/* Synthesised sound effects and music */

/* ---------- audio ---------- */
let ac, master, sfxBus, musicBus, musicTimer = null, musicStep = 0;
function audio(){
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 1; musicBus.connect(master);
    master.gain.value = S.muted ? 0 : .6;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function clink(freq, vol=.16, ratio=2.76, dur=.14){
  if (!S.settings.sfx || S.muted) return;
  const a = audio(), t = a.currentTime;
  [[freq,1,dur],[freq*ratio,.35,dur*.6],[freq*4.07,.1,dur*.4]].forEach(([f,g,d]) => {
    const o = a.createOscillator(), e = a.createGain();
    o.type = 'sine'; o.frequency.value = f;
    e.gain.setValueAtTime(.0001, t);
    e.gain.exponentialRampToValueAtTime(vol*g, t + .004);
    e.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(e).connect(sfxBus); o.start(t); o.stop(t + d + .02);
  });
}
function thud(){
  if (!S.settings.sfx || S.muted) return;
  const a = audio(), t = a.currentTime, len = .5;
  const buf = a.createBuffer(1, a.sampleRate*len, a.sampleRate), ch = buf.getChannelData(0);
  for (let i=0;i<ch.length;i++) ch[i] = (Math.random()*2-1) * Math.pow(1 - i/ch.length, 3);
  const src = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 700; g.gain.value = .35;
  src.connect(lp).connect(g).connect(sfxBus); src.start(t);
  for (let i=0;i<14;i++) setTimeout(() => clink(1500 - i*60 + Math.random()*200, .08*(1 - i/16), 2.6 + Math.random()*.4, .1), 40 + i*45 + Math.random()*30);
}
const CHORDS = [[220,261.63,329.63],[174.61,220,261.63],[196,246.94,293.66],[164.81,207.65,246.94]];
function playChord(){
  if (!S.settings.music || S.muted) return;
  const a = audio(), t = a.currentTime;
  CHORDS[musicStep++ % CHORDS.length].forEach(f => {
    const o = a.createOscillator(), e = a.createGain();
    o.type = 'triangle'; o.frequency.value = f/2;
    e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(.02, t + .9); e.gain.exponentialRampToValueAtTime(.0001, t + 3.6);
    o.connect(e).connect(musicBus); o.start(t); o.stop(t + 3.7);
  });
}
function syncMusic(){
  if (S.settings.music && !S.muted && ac) { if (!musicTimer) { playChord(); musicTimer = setInterval(playChord, 3400); } }
  else if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
